// Fichas técnicas en PDF: archivos de public/fichas, una por producto del catálogo publicado.
// Son documentos de laboratorio (datos de identificación, almacenamiento, reconstitución y manejo), sin dosis ni
// pureza. Solo los productos de esta lista muestran el botón de descarga; si se agrega un producto nuevo, se suma
// su archivo con el mismo nombre y su slug aquí.
const conFicha = new Set([
  "bpc-157",
  "bpc-tb-blend",
  "retatrutide",
  "tesamorelin",
  "glow",
  "mots-c",
  "nad",
  "agua-bacteriostatica",
]);

// Un producto separado de otro (p. ej. Retatrutide 20 mg con nombre propio) tiene otra dirección pero el mismo
// número CAS: usa la ficha del producto original.
const porCas: Record<string, string> = { "2381089-83-2": "retatrutide" };

export const fichaPdf = (slug: string, cas?: string | null) => {
  const base = conFicha.has(slug) ? slug : cas ? porCas[cas.trim()] : undefined;
  return base ? `/fichas/peplabs-ficha-${base}.pdf` : null;
};
