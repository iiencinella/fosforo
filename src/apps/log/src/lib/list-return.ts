/** Only return to the local logs list; reject protocol-relative and external URLs. */
export function getLogsReturnPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/logs";
  }

  try {
    const url = new URL(value, "https://fosforo.invalid");
    if (url.origin !== "https://fosforo.invalid" || url.pathname !== "/logs") {
      return "/logs";
    }
    return `${url.pathname}${url.search}`;
  } catch {
    return "/logs";
  }
}
