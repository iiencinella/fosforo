/**
 * Convierte el cuerpo Markdown de una novedad en un resumen de texto plano,
 * para descripciones meta, tarjetas y datos estructurados.
 */
export function summarizeBody(markdown: string, maxLength = 160): string {
  const normalized = markdown
    .replace(/[#*_`>\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength - 3).trim()}...`;
}
