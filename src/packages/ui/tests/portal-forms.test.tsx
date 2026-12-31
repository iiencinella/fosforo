import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PortalContactForm } from "../src/portal-contact-form.js";
import { PortalFeedbackForm } from "../src/portal-feedback-form.js";
import {
  PORTAL_FORM_MESSAGES,
  getPortalFormBanner,
} from "../src/portal-form-utils.js";

function mockJsonResponse({
  ok,
  status,
  body,
}: {
  ok: boolean;
  status: number;
  body: Record<string, unknown>;
}) {
  return {
    ok,
    status,
    json: async () => body,
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

describe("banner de estado de formularios", () => {
  it("resuelve éxito y tipos de error desde los parámetros de la URL", () => {
    expect(getPortalFormBanner("contact", new URLSearchParams("ok=1"))).toEqual(
      {
        status: "success",
        message: PORTAL_FORM_MESSAGES.contactSuccess,
      },
    );

    expect(
      getPortalFormBanner("feedback", new URLSearchParams("error=limite")),
    ).toEqual({
      status: "error",
      message: PORTAL_FORM_MESSAGES.rateLimited,
    });

    expect(
      getPortalFormBanner("contact", new URLSearchParams("error=desconocido")),
    ).toEqual({
      status: "error",
      message: PORTAL_FORM_MESSAGES.unexpected,
    });
  });
});

describe("formulario de contacto", () => {
  it("muestra un checkbox de privacidad visible y obligatorio", () => {
    render(<PortalContactForm />);

    const checkbox = screen.getByRole("checkbox", {
      name: /Acepto que Fósforo use mis datos/,
    }) as HTMLInputElement;

    expect(checkbox.type).toBe("checkbox");
    expect(checkbox.required).toBe(true);
    expect(checkbox.checked).toBe(false);
    expect(
      document.querySelector('input[type="hidden"][name="privacy"]'),
    ).toBeNull();
    expect(
      screen
        .getByRole("link", { name: "el aviso de privacidad" })
        .getAttribute("href"),
    ).toBe("/privacidad");
    expect(
      (
        screen.getByRole("button", {
          name: "Enviar mensaje",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it("habilita el envío solo mientras el aviso de privacidad está aceptado", () => {
    render(<PortalContactForm />);

    const submit = screen.getByRole("button", {
      name: "Enviar mensaje",
    }) as HTMLButtonElement;
    const privacy = screen.getByRole("checkbox");

    expect(submit.disabled).toBe(true);
    fireEvent.click(privacy);
    expect(submit.disabled).toBe(false);
    fireEvent.click(privacy);
    expect(submit.disabled).toBe(true);
  });

  it("mantiene el botón habilitado en el HTML inicial para el fallback sin JavaScript", () => {
    const html = renderToStaticMarkup(<PortalContactForm />);
    const button = html.match(/<button[^>]*type="submit"[^>]*>/)?.[0];

    expect(button).toBeDefined();
    expect(button).not.toContain("disabled");
  });

  it("valida campos, asocia errores accesibles y enfoca el primero inválido", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<PortalContactForm />);

    const form = screen
      .getByRole("button", { name: "Enviar mensaje" })
      .closest("form") as HTMLFormElement;
    fireEvent.submit(form);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(PORTAL_FORM_MESSAGES.validation);

    const nameInput = screen.getByLabelText("Nombre");
    const privacy = screen.getByRole("checkbox");
    expect(nameInput.getAttribute("aria-invalid")).toBe("true");
    expect(nameInput.getAttribute("aria-describedby")).toBe(
      "contact-first-name-error",
    );
    expect(privacy.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(nameInput);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("envía el consentimiento real y muestra éxito limpiando el formulario", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      mockJsonResponse({
        ok: true,
        status: 200,
        body: {
          success: true,
          message: PORTAL_FORM_MESSAGES.contactSuccess,
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    render(<PortalContactForm />);

    const nameInput = screen.getByLabelText("Nombre") as HTMLInputElement;
    const lastNameInput = screen.getByLabelText("Apellido") as HTMLInputElement;
    const emailInput = screen.getByLabelText("Email") as HTMLInputElement;
    const messageInput = screen.getByLabelText(
      "Mensaje",
    ) as HTMLTextAreaElement;
    const privacy = screen.getByRole("checkbox") as HTMLInputElement;

    fireEvent.change(nameInput, { target: { value: "Ana" } });
    fireEvent.change(lastNameInput, { target: { value: "Pérez" } });
    fireEvent.change(emailInput, { target: { value: "ana@example.com" } });
    fireEvent.change(messageInput, { target: { value: "Hola" } });
    fireEvent.click(privacy);

    const form = screen
      .getByRole("button", { name: "Enviar mensaje" })
      .closest("form") as HTMLFormElement;
    fireEvent.submit(form);

    const status = await screen.findByRole("status");
    expect(status.textContent).toContain(PORTAL_FORM_MESSAGES.contactSuccess);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/contact",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Ana Pérez",
          email: "ana@example.com",
          message: "Hola",
          privacy: true,
        }),
      }),
    );
    await waitFor(() => expect(nameInput.value).toBe(""));
    expect(privacy.checked).toBe(false);
  });

  it("muestra errores de campo devueltos por el servidor", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        mockJsonResponse({
          ok: false,
          status: 400,
          body: {
            success: false,
            code: "PORTAL_VALIDATION_ERROR",
            message: PORTAL_FORM_MESSAGES.validation,
            fieldErrors: {
              email:
                "Revisá el email. Debe tener el formato nombre@correo.com.",
            },
          },
        }),
      ),
    );
    render(<PortalContactForm />);

    fireEvent.change(screen.getByLabelText("Nombre"), {
      target: { value: "Ana" },
    });
    fireEvent.change(screen.getByLabelText("Apellido"), {
      target: { value: "Pérez" },
    });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "ana@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Mensaje"), {
      target: { value: "Hola" },
    });
    fireEvent.click(screen.getByRole("checkbox"));

    const form = screen
      .getByRole("button", { name: "Enviar mensaje" })
      .closest("form") as HTMLFormElement;
    fireEvent.submit(form);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(PORTAL_FORM_MESSAGES.validation);
    const emailInput = screen.getByLabelText("Email");
    expect(emailInput.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/Debe tener el formato/)).toBeTruthy();
    expect(document.activeElement).toBe(emailInput);
  });

  it("muestra el aviso inicial recibido por parámetros sin esperar interacción", () => {
    render(
      <PortalContactForm
        initialBanner={{
          status: "success",
          message: PORTAL_FORM_MESSAGES.contactSuccess,
        }}
      />,
    );

    expect(screen.getByRole("status").textContent).toContain(
      PORTAL_FORM_MESSAGES.contactSuccess,
    );
  });
});

describe("formulario de feedback", () => {
  it("habilita el envío solo mientras el aviso de privacidad está aceptado", () => {
    render(<PortalFeedbackForm />);

    const submit = screen.getByRole("button", {
      name: "Enviar sugerencia",
    }) as HTMLButtonElement;
    const privacy = screen.getByRole("checkbox");

    expect(submit.disabled).toBe(true);
    fireEvent.click(privacy);
    expect(submit.disabled).toBe(false);
    fireEvent.click(privacy);
    expect(submit.disabled).toBe(true);
  });

  it("mantiene el botón habilitado en el HTML inicial para el fallback sin JavaScript", () => {
    const html = renderToStaticMarkup(<PortalFeedbackForm />);
    const button = html.match(/<button[^>]*type="submit"[^>]*>/)?.[0];

    expect(button).toBeDefined();
    expect(button).not.toContain("disabled");
  });

  it("valida mínimo de mensaje, categoría y privacidad con foco accesible", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<PortalFeedbackForm />);

    const messageInput = screen.getByLabelText("Mensaje");
    expect(messageInput.getAttribute("minlength")).toBe("20");

    fireEvent.change(screen.getByLabelText("Nombre"), {
      target: { value: "Luis" },
    });
    fireEvent.change(screen.getByLabelText("Email o medio de contacto"), {
      target: { value: "luis@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Categoría"), {
      target: { value: "ux" },
    });
    fireEvent.change(messageInput, { target: { value: "Muy corto" } });

    const form = screen
      .getByRole("button", { name: "Enviar sugerencia" })
      .closest("form") as HTMLFormElement;
    fireEvent.submit(form);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(PORTAL_FORM_MESSAGES.validation);
    expect(screen.getByText(/mínimo 20 caracteres/)).toBeTruthy();
    expect(messageInput.getAttribute("aria-invalid")).toBe("true");
    expect(messageInput.getAttribute("aria-describedby")).toBe(
      "feedback-message-error",
    );
    const privacy = screen.getByRole("checkbox");
    expect(privacy.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(messageInput);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("envía feedback válido y limpia el formulario", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      mockJsonResponse({
        ok: true,
        status: 200,
        body: {
          success: true,
          message: PORTAL_FORM_MESSAGES.feedbackSuccess,
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    render(<PortalFeedbackForm />);

    const nameInput = screen.getByLabelText("Nombre") as HTMLInputElement;
    const contactInput = screen.getByLabelText(
      "Email o medio de contacto",
    ) as HTMLInputElement;
    const categorySelect = screen.getByLabelText(
      "Categoría",
    ) as HTMLSelectElement;
    const messageInput = screen.getByLabelText(
      "Mensaje",
    ) as HTMLTextAreaElement;
    const privacy = screen.getByRole("checkbox") as HTMLInputElement;

    fireEvent.change(nameInput, { target: { value: "Luis" } });
    fireEvent.change(contactInput, { target: { value: "luis@example.com" } });
    fireEvent.change(categorySelect, { target: { value: "ux" } });
    fireEvent.change(messageInput, {
      target: { value: "La navegación móvil necesita mejorar" },
    });
    fireEvent.click(privacy);

    const form = screen
      .getByRole("button", { name: "Enviar sugerencia" })
      .closest("form") as HTMLFormElement;
    fireEvent.submit(form);

    const status = await screen.findByRole("status");
    expect(status.textContent).toContain(PORTAL_FORM_MESSAGES.feedbackSuccess);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/feedback",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Luis",
          contact_channel: "luis@example.com",
          category: "ux",
          message: "La navegación móvil necesita mejorar",
          privacy: true,
        }),
      }),
    );
    await waitFor(() => expect(nameInput.value).toBe(""));
    expect(privacy.checked).toBe(false);
  });

  it("muestra el aviso inicial de error recibido por parámetros", () => {
    render(
      <PortalFeedbackForm
        initialBanner={{
          status: "error",
          message: PORTAL_FORM_MESSAGES.rateLimited,
        }}
      />,
    );

    expect(screen.getByRole("alert").textContent).toContain(
      PORTAL_FORM_MESSAGES.rateLimited,
    );
  });
});
