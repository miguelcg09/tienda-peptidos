// Tipos y reglas de los documentos, sin acceso a la base: los usan el panel, la biblioteca y la ficha.
export const documentKinds = ["coa", "ficha", "publicacion", "fabricante", "seguridad", "regulatorio"] as const;
export type DocumentKind = (typeof documentKinds)[number];
export const kindLabel: Record<DocumentKind, string> = {
  coa: "Certificado de análisis",
  ficha: "Ficha técnica",
  publicacion: "Publicación científica",
  fabricante: "Documentación del fabricante",
  seguridad: "Información de seguridad",
  regulatorio: "Información regulatoria",
};
export const isKind = (v: unknown): v is DocumentKind => (documentKinds as readonly unknown[]).includes(v);

export type DocumentStatus = "revision" | "publicado" | "desactivado";
export const statusLabel: Record<DocumentStatus, string> = { revision: "En revisión", publicado: "Publicado", desactivado: "Desactivado" };
// Color de la etiqueta de estado en el panel
export const statusTone: Record<DocumentStatus, string> = { revision: "bg-amber-100 text-amber-900", publicado: "bg-accent/10 text-accent", desactivado: "bg-gray-200 text-gray-800" };

// Qué respalda una publicación. Un resultado en células o animales no es un uso autorizado en personas.
export const evidenceLabel = {
  preclinico: "Estudio preclínico (células o animales)",
  clinico: "Ensayo clínico en personas",
  revision: "Revisión de literatura",
  autorizado: "Documento de una agencia sanitaria",
} as const;
export type Evidence = keyof typeof evidenceLabel;
export const isEvidence = (v: string): v is Evidence => Object.hasOwn(evidenceLabel, v);

export type StoreDocument = {
  id: number;
  kind: DocumentKind;
  status: DocumentStatus;
  title: string;
  productSlug?: string;
  variantId?: string;
  lot: string;
  manufacturer: string;
  lab: string;
  docDate?: string; // AAAA-MM-DD: análisis en un certificado, publicación en el resto
  results: string;
  evidence: string;
  url: string;
  version: number; // 0 = sin archivo
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
};

// Lo que falta para poder publicar. Un certificado sin estos datos no se puede comparar con un vial.
export function missingToPublish(d: StoreDocument): string[] {
  const miss: string[] = [];
  if (d.kind === "coa") {
    if (d.version === 0) miss.push("el PDF original");
    if (!d.productSlug) miss.push("el producto");
    if (!d.lot) miss.push("el número de lote");
    if (!d.manufacturer) miss.push("el fabricante");
    if (!d.lab) miss.push("el laboratorio que lo emitió");
    if (!d.docDate) miss.push("la fecha del análisis");
  } else {
    if (d.version === 0 && !d.url) miss.push("un PDF o un enlace");
    if (d.kind === "publicacion" && !isEvidence(d.evidence)) miss.push("el tipo de estudio");
  }
  return miss;
}

// Certificados y PDF propios se abren en la tienda; las publicaciones pueden vivir en el sitio de la revista.
export const documentHref = (d: Pick<StoreDocument, "id" | "version" | "url">) => (d.version > 0 ? `/documentos/archivo/${d.id}` : d.url);
