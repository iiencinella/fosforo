import { describe, expect, it } from "vitest";
import { buildWhatsAppHelpHref, normalizeWhatsAppNumber } from "@/lib/whatsapp";

function expectedMessage(appName: string): string {
  return [
    "Hola.",
    `Vi la aplicación ${appName} en el Portal Fósforo y me gustaría colaborar con su desarrollo.`,
    "¿Cómo puedo contribuir?",
  ].join("\n");
}

describe("enlace de ayuda por WhatsApp", () => {
  it("normaliza el número a dígitos", () => {
    expect(normalizeWhatsAppNumber("+54 343 470-8954")).toBe("543434708954");
  });

  it.each([
    "Chatbot",
    "Horarios de Misas",
    "Calendario & Adviento",
    "Formación",
  ])("codifica una sola vez el mensaje para %s", (appName) => {
    const href = buildWhatsAppHelpHref(appName, "+54 343 470-8954");
    const [base, encodedMessage] = href.split("?text=");

    expect(base).toBe("https://wa.me/543434708954");
    expect(encodedMessage).toBeDefined();

    const decodedOnce = decodeURIComponent(encodedMessage ?? "");
    expect(decodedOnce).toBe(expectedMessage(appName));
    expect(decodedOnce).not.toContain("%20");
    expect(decodedOnce).not.toContain("%25");
    expect(new URL(href).searchParams.get("text")).toBe(
      expectedMessage(appName),
    );
  });
});
