export function normalizeWhatsAppNumber(number: string): string {
  return number.replace(/\D/g, "");
}

export function buildWhatsAppHelpHref(appName: string, number: string): string {
  const normalizedNumber = normalizeWhatsAppNumber(number);
  const message = [
    "Hola.",
    `Vi la aplicación ${appName} en el Portal Fósforo y me gustaría colaborar con su desarrollo.`,
    "¿Cómo puedo contribuir?",
  ].join("\n");

  return `https://wa.me/${normalizedNumber}?text=${encodeURIComponent(message)}`;
}
