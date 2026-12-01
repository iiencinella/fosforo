import { useEffect, useState, useSyncExternalStore } from "react";

function subscribe(callback: () => void) {
  document.addEventListener("fullscreenchange", callback);
  return () => document.removeEventListener("fullscreenchange", callback);
}

function getSnapshot() {
  if (!document.fullscreenEnabled || typeof document.documentElement.requestFullscreen !== "function" || typeof document.exitFullscreen !== "function") return "unsupported";
  return document.fullscreenElement ? "active" : "inactive";
}

/** Pantalla completa opcional: el layout funciona igualmente sin esta API. */
export function FullscreenControl({ showEnter = true }: { showEnter?: boolean }) {
  const state = useSyncExternalStore(subscribe, getSnapshot, () => "unsupported");
  const [error, setError] = useState(false);

  useEffect(() => {
    const onError = () => setError(true);
    document.addEventListener("fullscreenerror", onError);
    return () => {
      document.removeEventListener("fullscreenerror", onError);
    };
  }, []);

  if (state === "unsupported" || (state === "inactive" && !showEnter)) return null;

  return (
    <span className="fullscreen-control">
      <button
        type="button"
        className="button secondary fullscreen-control__button"
        onClick={async () => {
          setError(false);
          try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
          } catch {
            setError(true);
          }
        }}
      >
        {state === "active" ? "Salir de pantalla completa" : "Pantalla completa"}
      </button>
      {error ? <span role="status">No se pudo cambiar la pantalla completa.</span> : null}
    </span>
  );
}
