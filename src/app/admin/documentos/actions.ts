"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { logAudit } from "@/lib/audit";
import { getProduct } from "@/lib/catalog";
import { getDocument, MAX_PDF, sameFileElsewhere, saveDocument, setDocumentStatus, type DocumentInput } from "@/lib/documents";
import { isEvidence, isKind, kindLabel, missingToPublish, type StoreDocument } from "@/lib/document-kinds";
import { showCertificates } from "@/lib/features";
import { isDayKey } from "@/lib/period";

const str = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
const LABELS: Partial<Record<keyof DocumentInput, string>> = {
  kind: "Tipo", title: "Título", productSlug: "Producto", variantId: "Presentación", lot: "Lote", manufacturer: "Fabricante", lab: "Laboratorio", docDate: "Fecha", results: "Resultados", evidence: "Tipo de estudio", url: "Enlace",
};

function httpsUrl(v: string) {
  try {
    const u = new URL(v);
    return u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

export async function saveDocumentAction(form: FormData) {
  const actor = await requireAdmin();
  const id = Number(str(form, "id", 12)) || null;
  const here = `/admin/documentos/${id ?? "nuevo"}`;
  const fail = (error: string): never => redirect(`${here}?error=${error}`);
  const before = id ? await getDocument(id) : null;
  if (id && !before) redirect("/admin/documentos");

  const kind = str(form, "kind", 20);
  if (!isKind(kind) || (kind === "coa" && !showCertificates())) return fail("tipo");
  const slug = str(form, "productSlug", 80);
  const product = slug ? await getProduct(slug, { includeHidden: true }) : null;
  if (slug && !product) return fail("producto");
  const variantId = str(form, "variantId", 120);
  if (variantId && !product?.variants.some((v) => v.id === variantId)) return fail("presentacion");
  const rawUrl = str(form, "url", 500);
  const url = rawUrl ? httpsUrl(rawUrl) : "";
  if (url == null) return fail("enlace");
  const date = str(form, "docDate", 10);
  if (date && !isDayKey(date)) return fail("fecha");
  const evidence = str(form, "evidence", 20);
  const lot = kind === "coa" ? str(form, "lot", 60) : "";
  const typed = str(form, "title", 160);
  const title = typed || (kind === "coa" && product ? `${product.name}${lot ? `, lote ${lot}` : ""}` : "");
  if (!title) return fail("titulo");

  let pdf: Uint8Array | null = null;
  const file = form.get("archivo");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_PDF) return fail("peso");
    pdf = new Uint8Array(await file.arrayBuffer());
    // El tipo se comprueba por el contenido, no por el nombre del archivo.
    if (new TextDecoder("latin1").decode(pdf.subarray(0, 5)) !== "%PDF-") return fail("pdf");
  }

  const input: DocumentInput = {
    kind, title, url, lot,
    productSlug: product?.slug,
    variantId: variantId || undefined,
    manufacturer: str(form, "manufacturer", 120),
    lab: kind === "coa" ? str(form, "lab", 120) : "",
    docDate: date || undefined,
    results: kind === "coa" ? str(form, "results", 2000) : "",
    evidence: kind === "publicacion" && isEvidence(evidence) ? evidence : "",
  };
  const changes = before ? (Object.keys(LABELS) as (keyof DocumentInput)[]).filter((k) => (before[k] ?? "") !== (input[k] ?? "")).map((k) => `${LABELS[k]}: «${before[k] || "vacío"}» → «${input[k] || "vacío"}»`) : [];
  if (before && !pdf && changes.length === 0) redirect(`${here}?guardado=igual`);

  const saved = await saveDocument(id, input, pdf, actor.name);
  if (!saved) redirect("/admin/documentos");
  const what = { entity: "documento", entityId: String(saved.id) };
  if (!before) await logAudit(actor, "documento.crear", { ...what, summary: `Creó «${saved.title}» (${kindLabel[kind].toLowerCase()})` });
  else if (changes.length) await logAudit(actor, "documento.editar", { ...what, summary: `Editó «${saved.title}»`, details: changes });
  if (pdf) await logAudit(actor, "documento.version", { ...what, summary: `Subió la versión ${saved.version} de «${saved.title}»` });
  revalidatePath("/", "layout");
  redirect(`/admin/documentos/${saved.id}?guardado=${before?.status === "publicado" ? "revision" : "ok"}`);
}

async function change(form: FormData, status: StoreDocument["status"]) {
  const actor = await requireAdmin();
  const doc = await getDocument(Number(str(form, "id", 12)));
  if (!doc) redirect("/admin/documentos");
  const here = `/admin/documentos/${doc.id}`;
  const reason = str(form, "motivo", 300);
  if (status === "publicado") {
    if (form.get("revisado") !== "on") redirect(`${here}?error=revisado`);
    if (missingToPublish(doc).length) redirect(`${here}?error=faltan`);
    if (doc.kind === "coa" && (await sameFileElsewhere(doc))) redirect(`${here}?error=repetido`);
  }
  if (status === "desactivado" && reason.length < 3) redirect(`${here}?error=motivo`);
  if (!(await setDocumentStatus(doc.id, status, str(form, "visto", 40)))) redirect(`${here}?error=cambio`);
  const verb = status === "publicado" ? "publicar" : status === "desactivado" ? "desactivar" : "revision";
  const text = status === "publicado" ? `Publicó «${doc.title}» (versión ${doc.version})` : status === "desactivado" ? `Desactivó «${doc.title}»: ${reason}` : `Devolvió «${doc.title}» a revisión`;
  await logAudit(actor, `documento.${verb}`, { entity: "documento", entityId: String(doc.id), summary: text });
  revalidatePath("/", "layout");
  redirect(`${here}?guardado=${status}`);
}

export async function publishDocument(form: FormData) { await change(form, "publicado"); }
export async function disableDocument(form: FormData) { await change(form, "desactivado"); }
export async function reviewDocument(form: FormData) { await change(form, "revision"); }
