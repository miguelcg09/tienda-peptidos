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

export const fichaPdf = (slug: string) => (conFicha.has(slug) ? `/fichas/peplabs-ficha-${slug}.pdf` : null);
