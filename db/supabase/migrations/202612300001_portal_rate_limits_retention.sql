-- Rate limit distribuido del portal y retención de datos personales.
--
-- - portal_rate_limits guarda un hash HMAC de la IP (la IP cruda nunca se persiste).
-- - check_portal_rate_limit usa ventana fija y lock de fila para concurrencia.
-- - pg_cron limpia claves de rate limit vencidas y purga envíos con más de 12 meses.

create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

create table if not exists public.portal_rate_limits (
  rate_key text primary key,
  window_started_at timestamptz not null default timezone('utc', now()),
  request_count integer not null default 0,
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_portal_rate_limits_window_started_at
  on public.portal_rate_limits(window_started_at);

alter table public.portal_rate_limits enable row level security;

revoke all on table public.portal_rate_limits from anon, authenticated;

create or replace function public.check_portal_rate_limit(
  p_rate_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := timezone('utc', now());
  v_window_started timestamptz;
  v_request_count integer;
  v_retry_after integer;
begin
  if p_rate_key is null
    or length(trim(p_rate_key)) = 0
    or p_limit is null
    or p_limit < 1
    or p_window_seconds is null
    or p_window_seconds < 1
  then
    raise exception 'invalid rate limit parameters';
  end if;

  insert into public.portal_rate_limits (rate_key, window_started_at, request_count, updated_at)
  values (p_rate_key, v_now, 0, v_now)
  on conflict (rate_key) do nothing;

  select window_started_at, request_count
  into v_window_started, v_request_count
  from public.portal_rate_limits
  where rate_key = p_rate_key
  for update;

  if not found then
    raise exception 'rate limit row missing for key %', p_rate_key;
  end if;

  if v_window_started + make_interval(secs => p_window_seconds) <= v_now then
    update public.portal_rate_limits
    set window_started_at = v_now,
        request_count = 1,
        updated_at = v_now
    where rate_key = p_rate_key;

    return query select true, 0;
    return;
  end if;

  if v_request_count >= p_limit then
    v_retry_after := greatest(
      1,
      ceil(
        extract(
          epoch from (
            v_window_started + make_interval(secs => p_window_seconds) - v_now
          )
        )
      )
    )::integer;

    return query select false, v_retry_after;
    return;
  end if;

  update public.portal_rate_limits
  set request_count = request_count + 1,
      updated_at = v_now
  where rate_key = p_rate_key;

  return query select true, 0;
end;
$$;

revoke all on function public.check_portal_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.check_portal_rate_limit(text, integer, integer)
  to service_role;

create or replace function public.cleanup_portal_rate_limits()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer := 0;
begin
  delete from public.portal_rate_limits
  where window_started_at < timezone('utc', now()) - interval '1 hour';

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.cleanup_portal_rate_limits()
  from public, anon, authenticated;
grant execute on function public.cleanup_portal_rate_limits()
  to service_role;

create or replace function public.purge_expired_portal_submissions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cutoff timestamptz := timezone('utc', now()) - interval '12 months';
  v_deleted integer := 0;
  v_count integer := 0;
begin
  delete from public.portal_submission_audit
  where (
      submission_type = 'contact'
      and submission_id in (
        select id
        from public.portal_contact_requests
        where created_at < v_cutoff
      )
    )
    or (
      submission_type = 'feedback'
      and submission_id in (
        select id
        from public.portal_feedback_items
        where created_at < v_cutoff
      )
    )
    or created_at < v_cutoff;

  get diagnostics v_count = row_count;
  v_deleted := v_deleted + v_count;

  delete from public.portal_contact_requests
  where created_at < v_cutoff;

  get diagnostics v_count = row_count;
  v_deleted := v_deleted + v_count;

  delete from public.portal_feedback_items
  where created_at < v_cutoff;

  get diagnostics v_count = row_count;
  v_deleted := v_deleted + v_count;

  return v_deleted;
end;
$$;

revoke all on function public.purge_expired_portal_submissions()
  from public, anon, authenticated;
grant execute on function public.purge_expired_portal_submissions()
  to service_role;

select cron.schedule(
  'portal-rate-limit-cleanup',
  '*/15 * * * *',
  $$select public.cleanup_portal_rate_limits();$$
);

select cron.schedule(
  'portal-submissions-retention',
  '0 4 * * *',
  $$select public.purge_expired_portal_submissions();$$
);
