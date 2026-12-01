import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Modal } from "../src/modal.js";
import { PortalHeader } from "../src/portal-header.js";
import { FullscreenControl } from "../src/fullscreen-control.js";
import { PortalBibleHub } from "../src/portal-bible-hub.js";

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes("max-width"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage?.clear();
});

describe("menú móvil compartido", () => {
  it("aísla el contenido, marca la página activa y restaura foco y scroll al cerrar", () => {
    const { container } = render(
      <>
        <PortalHeader links={[{ href: "/apps", label: "Aplicaciones" }]} currentPath="/apps" hideAuth />
        <main>Contenido</main>
      </>,
    );
    const trigger = screen.getByRole("button", { name: "Abrir menu principal" });
    fireEvent.click(trigger);

    const panel = screen.getByRole("dialog", { name: "Menú principal" });
    expect(document.activeElement).toBe(panel);
    expect(within(panel).getByRole("link", { name: "Aplicaciones" }).getAttribute("aria-current")).toBe("page");
    expect(container.querySelector("main")?.inert).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");

    const close = within(panel).getByRole("button", { name: "Cerrar menú" });
    const last = within(panel).getByRole("link", { name: "Sumate" });
    close.focus();
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(close);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(container.querySelector("main")?.inert).toBeFalsy();
    expect(document.body.style.overflow).toBe("");
    expect(document.activeElement).toBe(trigger);
  });
});

describe("modos móviles de Biblia", () => {
  it("cambia de modo y actualiza la URL sin perder la fecha elegida", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, reading: null }) }));
    window.history.replaceState({}, "", "/?modo=lectura&book=genesis&chapter=1&version=pd");
    render(<PortalBibleHub books={[{ slug: "genesis", name: "Génesis", chapters: 50 }]} defaultBookSlug="genesis" defaultChapter={1} defaultVersionCode="pd" defaultDate="2026-11-29" />);
    const nav = screen.getByRole("navigation", { name: "Modos de Biblia" });
    fireEvent.click(within(nav).getByRole("button", { name: "Liturgia" }));
    expect(within(nav).getByRole("button", { name: "Liturgia" }).getAttribute("aria-current")).toBe("page");
    await waitFor(() => expect(window.location.search).toContain("modo=liturgia"));
    expect(window.location.search).toContain("date=2026-11-29");
  });

  it("cierra el modal con atrás sin perder el estado ni los parámetros externos", async () => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, verses: [], reading: null }) }));
    window.history.replaceState({ astroTest: "conservado" }, "", "/?modo=lectura&book=genesis&chapter=1&version=pd&origen=portal");
    render(<PortalBibleHub books={[{ slug: "genesis", name: "Génesis", chapters: 50 }]} defaultBookSlug="genesis" defaultChapter={1} defaultVersionCode="pd" defaultDate="2026-11-29" />);
    const readButton = await screen.findByRole("button", { name: "Leer Génesis 1" });
    await waitFor(() => expect(readButton.hasAttribute("disabled")).toBe(false));
    fireEvent.click(readButton);
    expect(await screen.findByRole("dialog", { name: "Génesis 1" })).toBeTruthy();
    expect(window.history.state.astroTest).toBe("conservado");
    window.history.back();
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Génesis 1" })).toBeNull());
    expect(window.location.search).toContain("origen=portal");
    expect(window.history.state.astroTest).toBe("conservado");
  });

  it("al volver desde un capítulo restaura los resultados de búsqueda", async () => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string) => ({
      ok: true,
      json: async () => url.includes("/search?")
        ? { success: true, total: 1, results: [{ bookSlug: "genesis", chapter: 1, verse: 1, reference: "Génesis 1:1", text: "En el principio", versionCode: "pd", bookName: "Génesis", rank: 1 }] }
        : { success: true, verses: [], reading: null },
    })));
    window.history.replaceState({}, "", "/?modo=busqueda&q=principio&version=pd");
    render(<PortalBibleHub books={[{ slug: "genesis", name: "Génesis", chapters: 50 }]} defaultMode="busqueda" defaultBookSlug="genesis" defaultChapter={1} defaultVersionCode="pd" defaultDate="2026-11-29" defaultQuery="principio" />);
    fireEvent.click(await screen.findByRole("button", { name: /Génesis 1:1 En el principio/ }));
    expect(await screen.findByRole("dialog", { name: "Génesis 1" })).toBeTruthy();
    window.history.back();
    await waitFor(() => expect(screen.getByRole("dialog", { name: "Resultados de busqueda" })).toBeTruthy());
    expect(window.location.search).toContain("modo=busqueda");
    expect(window.location.search).toContain("q=principio");
  });
});

describe("modal compartido", () => {
  it("permite presentar una sheet y delega Escape y backdrop al cierre", () => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
    const onClose = vi.fn();
    render(<Modal open title="Filtros" presentation="sheet" onClose={onClose}>Contenido</Modal>);
    const dialog = screen.getByRole("dialog", { name: "Filtros" });
    expect(dialog.classList.contains("overlay-modal--sheet")).toBe(true);
    fireEvent(dialog, new Event("cancel", { bubbles: false, cancelable: true }));
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe("pantalla completa opcional", () => {
  it("no ofrece la acción cuando no está soportada", () => {
    render(<FullscreenControl />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("entra, sale y comunica rechazos sin bloquear la página", async () => {
    let active: Element | null = null;
    Object.defineProperty(document, "fullscreenEnabled", { configurable: true, value: true });
    Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => active });
    document.documentElement.requestFullscreen = vi.fn(async () => {
      active = document.documentElement;
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    document.exitFullscreen = vi.fn(async () => {
      active = null;
      document.dispatchEvent(new Event("fullscreenchange"));
    });

    render(<FullscreenControl />);
    fireEvent.click(screen.getByRole("button", { name: "Pantalla completa" }));
    await screen.findByRole("button", { name: "Salir de pantalla completa" });
    fireEvent.click(screen.getByRole("button", { name: "Salir de pantalla completa" }));
    await screen.findByRole("button", { name: "Pantalla completa" });
    vi.mocked(document.documentElement.requestFullscreen).mockRejectedValueOnce(new Error("denegado"));
    fireEvent.click(screen.getByRole("button", { name: "Pantalla completa" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("No se pudo"));

    delete (document as Document & { fullscreenEnabled?: boolean }).fullscreenEnabled;
    delete (document as Document & { fullscreenElement?: Element | null }).fullscreenElement;
    delete (document.documentElement as HTMLElement & { requestFullscreen?: () => Promise<void> }).requestFullscreen;
    delete (document as Document & { exitFullscreen?: () => Promise<void> }).exitFullscreen;
  });
});
