import "server-only";
import { createHash } from "node:crypto";
import { hasFase5, query, transaction } from "./db";
import { slugify } from "./products";
import { isKind, type DocumentStatus, type StoreDocument } from "./document-kinds";

// Documentos de la tienda: certificados de análisis, publicaciones y otros PDF. Nacen «en revisión» y solo los
// publicados se ven en el sitio. Cada archivo nuevo es una versión: las anteriores se conservan y no se pueden borrar.

export const MAX_PDF = 4 * 1024 * 1024;

type Row = {
  id: number; kind: string; status: string; title: string; product_slug: string | null; variant_id: string | null; lot: string; manufacturer: string; lab: string;
  doc_date: string | null; results: string; evidence: string; url: string; version: number; created_at: string | Date; updated_at: string | Date; published_at: string | Date | null;
};
const iso = (v: string | Date) => new Date(v).toISOString();
const toDoc = (r: Row): StoreDocument => ({
  id: Number(r.id), kind: isKind(r.kind) ? r.kind : "ficha", status: r.status as DocumentStatus, title: r.title, productSlug: r.product_slug ?? undefined, variantId: r.variant_id ?? undefined,
  lot: r.lot, manufacturer: r.manufacturer, lab: r.lab, docDate: r.doc_date ?? undefined, results: r.results, evidence: r.evidence, url: r.url, version: Number(r.version),
  createdAt: iso(r.created_at), updatedAt: iso(r.updated_at), publishedAt: r.published_at ? iso(r.published_at) : undefined,
});

export async function listDocuments(f: { published?: boolean; productSlug?: string } = {}): Promise<StoreDocument[]> {
  if (!(await hasFase5())) return [];
  const conds: string[] = [];
  const params: unknown[] = [];
  if (f.published) conds.push("status = 'publicado'");
  if (f.productSlug) { params.push(f.productSlug); conds.push(`product_slug = $${params.length}`); }
  const rows = await query<Row>(`SELECT * FROM documents ${conds.length ? `WHERE ${conds.join(" AND ")}` : ""} ORDER BY COALESCE(doc_date, '') DESC, id DESC`, params);
  return rows.map(toDoc);
}

export async function getDocument(id: number): Promise<StoreDocument | null> {
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647 || !(await hasFase5())) return null;
  const [r] = await query<Row>("SELECT * FROM documents WHERE id = $1", [id]);
  return r ? toDoc(r) : null;
}

export type DocumentInput = Pick<StoreDocument, "kind" | "title" | "productSlug" | "variantId" | "lot" | "manufacturer" | "lab" | "docDate" | "results" | "evidence" | "url">;

// Guarda los datos y, si viene, el archivo como versión nueva. Cambiar un documento publicado lo devuelve a revisión:
// lo que ve el público siempre es algo que una persona revisó tal como está.
export async function saveDocument(id: number | null, d: DocumentInput, pdf: Uint8Array | null, actorName: string): Promise<StoreDocument | null> {
  return transaction(async () => {
    const values = [d.kind, d.title, d.productSlug ?? null, d.variantId ?? null, d.lot, d.manufacturer, d.lab, d.docDate ?? null, d.results, d.evidence, d.url];
    let row: Row | undefined;
    if (id == null) {
      [row] = await query<Row>(
        `INSERT INTO documents (kind, title, product_slug, variant_id, lot, manufacturer, lab, doc_date, results, evidence, url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
        values,
      );
    } else {
      [row] = await query<Row>(
        `UPDATE documents SET kind = $1, title = $2, product_slug = $3, variant_id = $4, lot = $5, manufacturer = $6, lab = $7, doc_date = $8, results = $9, evidence = $10, url = $11,
                status = 'revision', published_at = NULL, updated_at = now() WHERE id = $12 RETURNING *`,
        [...values, id],
      );
    }
    if (!row) return null;
    if (pdf) {
      const version = Number(row.version) + 1;
      await query("INSERT INTO document_files (document_id, version, size, sha256, data, actor_name) VALUES ($1, $2, $3, $4, $5, $6)", [
        row.id, version, pdf.byteLength, createHash("sha256").update(pdf).digest("hex"), Buffer.from(pdf), actorName,
      ]);
      [row] = await query<Row>("UPDATE documents SET version = $2 WHERE id = $1 RETURNING *", [row.id, version]);
    }
    return toDoc(row);
  });
}

// Cambia el estado solo si el documento sigue siendo el que la persona tenía en pantalla.
export async function setDocumentStatus(id: number, status: DocumentStatus, seenUpdatedAt: string): Promise<boolean> {
  return transaction(async () => {
    const [r] = await query<Row>("SELECT * FROM documents WHERE id = $1 FOR UPDATE", [id]);
    if (!r || iso(r.updated_at) !== seenUpdatedAt) return false;
    await query(`UPDATE documents SET status = $2, updated_at = now(), published_at = ${status === "publicado" ? "now()" : "NULL"} WHERE id = $1`, [id, status]);
    return true;
  });
}

// ¿El mismo archivo ya se usa como certificado de otro producto o lote? Un certificado describe un solo lote.
export async function sameFileElsewhere(d: StoreDocument): Promise<StoreDocument | null> {
  const [r] = await query<Row>(
    `SELECT o.* FROM document_files mine
       JOIN document_files f ON f.sha256 = mine.sha256 AND f.document_id <> mine.document_id
       JOIN documents o ON o.id = f.document_id AND o.version = f.version
      WHERE mine.document_id = $1 AND mine.version = $2 AND o.kind = 'coa' AND o.status <> 'desactivado'
        AND (o.product_slug IS DISTINCT FROM $3 OR lower(o.lot) <> lower($4)) LIMIT 1`,
    [d.id, d.version, d.productSlug ?? null, d.lot],
  );
  return r ? toDoc(r) : null;
}

export type FileVersion = { version: number; size: number; sha256: string; at: string; actorName: string };
export async function listVersions(id: number): Promise<FileVersion[]> {
  const rows = await query<{ version: number; size: number; sha256: string; at: string | Date; actor_name: string }>(
    "SELECT version, size, sha256, at, actor_name FROM document_files WHERE document_id = $1 ORDER BY version DESC", [id]);
  return rows.map((r) => ({ version: Number(r.version), size: Number(r.size), sha256: r.sha256, at: iso(r.at), actorName: r.actor_name }));
}

export async function readFile(id: number, version: number): Promise<{ data: Uint8Array<ArrayBuffer>; sha256: string } | null> {
  const [r] = await query<{ data: Uint8Array; sha256: string }>("SELECT data, sha256 FROM document_files WHERE document_id = $1 AND version = $2", [id, version]);
  return r ? { data: new Uint8Array(r.data), sha256: r.sha256 } : null;
}

// Nombre parejo para las descargas: neopep-coa-glow-lote-a123-v1.pdf
export function fileName(d: StoreDocument, version = d.version) {
  const parts = ["neopep", d.kind, d.kind === "coa" ? d.productSlug ?? "" : slugify(d.title).slice(0, 60), d.lot ? `lote-${slugify(d.lot)}` : "", `v${version}`];
  return `${parts.filter(Boolean).join("-")}.pdf`;
}
