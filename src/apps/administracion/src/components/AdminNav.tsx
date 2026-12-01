import { useEffect, useRef, useState } from "react";

type LinkItem = { href: string; label: string };

export default function AdminNav(props: {
  links: LinkItem[];
  currentPath: string;
}) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 900px)");
    const closeOnDesktop = () => { if (!media.matches) setOpen(false); };
    media.addEventListener("change", closeOnDesktop);
    return () => media.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <>
      <button
        type="button"
        className="nav-hamburger"
        aria-label={open ? "Cerrar menú de navegación" : "Abrir menú de navegación"}
        aria-expanded={open}
        aria-controls="admin-mobile-nav"
        onClick={() => setOpen((value) => !value)}
      >
        <span />
        <span />
        <span />
      </button>

      <nav
        className="admin-nav admin-nav--desktop"
        aria-label="Navegación principal"
      >
        {props.links.map((link) => (
          <a
            key={link.href}
            href={link.href}
            className={
              props.currentPath.startsWith(link.href) ? "is-active" : ""
            }
            aria-current={props.currentPath.startsWith(link.href) ? "page" : undefined}
          >
            {link.label}
          </a>
        ))}
      </nav>

      <dialog
        id="admin-mobile-nav"
        ref={dialogRef}
        className="admin-drawer"
        aria-label="Menú de administración"
        onCancel={(event) => { event.preventDefault(); setOpen(false); }}
        onClick={(event) => { if (event.target === dialogRef.current) setOpen(false); }}
      >
        <div className="admin-drawer__panel">
          <button type="button" className="button-secondary" onClick={() => setOpen(false)}>Cerrar menú</button>
          <nav className="admin-nav admin-nav--mobile" aria-label="Navegación móvil">
            {props.links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className={props.currentPath.startsWith(link.href) ? "is-active" : ""}
                aria-current={props.currentPath.startsWith(link.href) ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      </dialog>
    </>
  );
}
