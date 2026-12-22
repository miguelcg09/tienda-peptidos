import "server-only";
import { listDocuments } from "./documents";
import { documentHref, evidenceLabel, isEvidence, kindLabel, type DocumentKind } from "./document-kinds";
import { fichaPdf, FICHAS_UPDATED } from "./fichas";
import { showCertificates } from "./features";
import { guides } from "./guides";
import type { Product } from "./products";

// Biblioteca pública: une las guías, las fichas en PDF y los documentos publicados desde el panel.
export type LibraryKind = "guia" | DocumentKind;
export const libraryLabel: Record<LibraryKind, string> = { guia: "Guía de laboratorio", ...kindLabel };
export type LibraryItem = {
  key: string;
  kind: LibraryKind;
  title: string;
  text: string;
  productSlug?: string;
  productName?: string;
  date?: string; // fecha del documento
  updated?: string; // última actualización en la tienda
  version?: number;
  href: string;
  download?: string;
  external?: boolean;
};

const CERT = /certificad|\bCOA\b/i;

export async function listLibrary(products: Product[]): Promise<LibraryItem[]> {
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  // Los documentos de un producto que no está a la venta no se listan
  const docs = (await listDocuments({ published: true })).filter((d) => d.kind !== "coa" || showCertificates()).filter((d) => !d.productSlug || bySlug.has(d.productSlug));
  return [
    ...docs.map((d): LibraryItem => ({
      key: `doc-${d.id}`,
      kind: d.kind,
      title: d.title,
      text: [isEvidence(d.evidence) ? evidenceLabel[d.evidence] : "", d.lot && `Lote ${d.lot}`, d.manufacturer, d.lab].filter(Boolean).join(" · "),
      productSlug: d.productSlug,
      productName: d.productSlug && bySlug.get(d.productSlug)?.name,
      date: d.docDate,
      updated: d.publishedAt,
      version: d.version || undefined,
      href: documentHref(d),
      download: d.version > 0 ? `${documentHref(d)}?descargar=1` : undefined,
      external: d.version === 0,
    })),
    ...products.flatMap((p): LibraryItem[] => {
      const pdf = fichaPdf(p.slug);
      return pdf ? [{ key: `ficha-${p.slug}`, kind: "ficha", title: `Ficha técnica: ${p.name}`, text: "Identificación, almacenamiento y manejo en laboratorio.", productSlug: p.slug, productName: p.name, updated: FICHAS_UPDATED, href: pdf, download: pdf }] : [];
    }),
    // Con los certificados en pausa, la biblioteca tampoco los menciona a través de las guías
    ...guides.filter((g) => showCertificates() || !CERT.test(g.title)).map((g): LibraryItem => ({ key: `guia-${g.slug}`, kind: "guia", title: g.title, text: showCertificates() || !CERT.test(g.description) ? g.description : "", updated: g.updated, href: `/guias/${g.slug}` })),
  ];
}

// Texto sin tildes ni mayúsculas, para buscar.
export const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
