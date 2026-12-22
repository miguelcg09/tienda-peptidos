import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage } from "@/lib/admin";
import { listEntityAudit } from "@/lib/audit";
import { getProducts } from "@/lib/catalog";
import { getDocument, listVersions, MAX_PDF, sameFileElsewhere } from "@/lib/documents";
import { documentKinds, evidenceLabel, isKind, kindLabel, missingToPublish, statusLabel, statusTone, type DocumentKind } from "@/lib/document-kinds";
import { showCertificates } from "@/lib/features";
import { stamp } from "@/lib/period";
import { disableDocument, publishDocument, reviewDocument, saveDocumentAction } from "../actions";
import { PdfField } from "../PdfField";
import { ProductPick } from "../ProductPick";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  tipo: "Elige el tipo de documento.",
  producto: "Ese producto ya no existe.",
  presentacion: "Esa presentación no es del producto elegido.",
  enlace: "El enlace debe empezar con https://.",
  fecha: "Revisa la fecha.",
  titulo: "Escribe un título.",
  peso: "El PDF pesa más de 4 MB.",
  pdf: "Ese archivo no es un PDF.",
  revisado: "Marca la casilla de revisión para publicar.",
  faltan: "Faltan datos para publicar.",
  repetido: "Ese mismo PDF ya está cargado como certificado de otro producto o lote. Revisa cuál corresponde.",
  motivo: "Escribe por qué lo desactivas.",
  cambio: "Otra persona cambió este documento mientras lo tenías abierto. Revísalo de nuevo.",
};
const DONE: Record<string, string> = {
  ok: "Guardado. Queda en revisión hasta que lo publiques.",
  igual: "No había cambios que guardar.",
  revision: "Guardado. Volvió a revisión y ya no se ve en la tienda: publícalo de nuevo cuando lo revises.",
  publicado: "Publicado. Ya se ve en la tienda.",
  desactivado: "Desactivado. Ya no se ve en la tienda.",
};

// Una misma ficha para crear y editar. Al elegir otro tipo se recarga con los campos que le corresponden.
export default async function EditarDocumento({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; guardado?: string; tipo?: string; producto?: string }> }) {
  await requirePage();
  const { id } = await params;
  const { error, guardado, tipo, producto } = await searchParams;
  const doc = id === "nuevo" ? null : /^\d{1,10}$/.test(id) ? await getDocument(Number(id)) : null;
  if (id !== "nuevo" && !doc) notFound();
  const products = await getProducts({ includeHidden: true });
  const kinds = documentKinds.filter((k) => k !== "coa" || showCertificates());
  const kind: DocumentKind = doc?.kind ?? (isKind(tipo) && kinds.includes(tipo) ? tipo : kinds[0]);
  const coa = kind === "coa";
  const [versions, history, twin] = doc ? await Promise.all([listVersions(doc.id), listEntityAudit("documento", String(doc.id)), coa ? sameFileElsewhere(doc) : null]) : [[], [], null];
  const missing = doc ? missingToPublish(doc) : [];

  return (
    <div className="max-w-3xl">
      <p className="text-sm"><Link href="/admin/documentos" className="text-accent hover:underline">← Documentos</Link></p>
      <h1 className="mt-2 font-display text-3xl font-bold [overflow-wrap:anywhere]">{doc ? doc.title : "Nuevo documento"}</h1>
      {doc && <p className="mt-2 text-sm"><span className={`rounded-btn px-2.5 py-0.5 text-xs font-semibold ${statusTone[doc.status]}`}>{statusLabel[doc.status]}</span> <span className="ml-2 text-muted">Último cambio: {stamp(doc.updatedAt)}</span></p>}
      {guardado && DONE[guardado] && <p role="status" className="mt-4 rounded-card bg-accent/10 p-3 text-sm text-accent">{DONE[guardado]}</p>}
      {error && <p role="alert" className="mt-4 rounded-card bg-red-500/10 p-3 text-sm text-red-800">{ERRORS[error] ?? "No se pudo guardar."}</p>}

      {!doc && (
        <nav aria-label="Tipo de documento" className="mt-6 flex flex-wrap gap-2">
          {kinds.map((k) => (
            <Link key={k} href={`/admin/documentos/nuevo?tipo=${k}`} aria-current={k === kind ? "true" : undefined} className={`inline-flex min-h-10 items-center rounded-btn border px-3 text-sm ${k === kind ? "border-accent bg-accent text-on-accent" : "hover:border-accent"}`}>{kindLabel[k]}</Link>
          ))}
        </nav>
      )}

      <form action={saveDocumentAction} className="mt-6 grid gap-4 sm:grid-cols-2">
        {doc && <input type="hidden" name="id" value={doc.id} />}
        <input type="hidden" name="kind" value={kind} />
        {coa && <p className="rounded-card border bg-menta p-4 text-sm sm:col-span-2">Sube solo el certificado original que entregó el laboratorio para este lote. Copia los datos tal como aparecen en el documento.</p>}
        <ProductPick key={kind} required={coa} slug={doc?.productSlug ?? producto ?? ""} variantId={doc?.variantId ?? ""} products={products.map((p) => ({ slug: p.slug, name: p.visible ? p.name : `${p.name} (oculto)`, variants: p.variants.map((v) => ({ id: v.id, label: v.label })) }))} />
        {coa && <label className="text-sm">Número de lote<input name="lot" maxLength={60} defaultValue={doc?.lot} placeholder="El impreso en la etiqueta" className="field" /></label>}
        <label className="text-sm">{coa ? "Fecha del análisis" : "Fecha del documento"}<input name="docDate" type="date" defaultValue={doc?.docDate} className="field" /></label>
        <label className="text-sm">{kind === "publicacion" ? "Autores o revista" : "Fabricante"}{coa ? "" : " (opcional)"}<input name="manufacturer" maxLength={120} defaultValue={doc?.manufacturer} className="field" /></label>
        {coa && <label className="text-sm">Laboratorio que lo emitió<input name="lab" maxLength={120} defaultValue={doc?.lab} className="field" /></label>}
        {kind === "publicacion" && (
          <label className="text-sm">Tipo de estudio
            <select name="evidence" defaultValue={doc?.evidence ?? ""} className="field">
              <option value="">Elige uno</option>
              {Object.entries(evidenceLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
        )}
        <label className="text-sm sm:col-span-2">Título{coa ? " (opcional)" : ""}<input name="title" required={!coa} maxLength={160} defaultValue={doc?.title} placeholder={coa ? "Se arma con el producto y el lote" : ""} className="field" /></label>
        {coa && <label className="text-sm sm:col-span-2">Resultados que declara el certificado (opcional)<textarea name="results" rows={3} maxLength={2000} defaultValue={doc?.results} placeholder="Uno por línea, igual que en el documento" className="field" /></label>}
        {!coa && <label className="text-sm sm:col-span-2">Enlace al original (si no subes un PDF)<input name="url" type="url" pattern="https://.*" title="Debe empezar con https://" maxLength={500} defaultValue={doc?.url} placeholder="https://" className="field" /></label>}
        <div className="sm:col-span-2"><PdfField maxMb={MAX_PDF / 1024 / 1024} label={doc && doc.version > 0 ? "Reemplazar el PDF (crea una versión nueva)" : "PDF, hasta 4 MB"} /></div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button className="btn-primary">Guardar</button>
          {doc?.status === "publicado" && <span className="text-sm text-muted">Al guardar un cambio, el documento vuelve a revisión.</span>}
        </div>
      </form>

      {doc && (
        <section aria-labelledby="h-estado" className="mt-10 grid gap-4 rounded-card border bg-surface p-5">
          <h2 id="h-estado" className="font-display text-xl font-bold">Publicación</h2>
          {doc.version > 0 && <p className="text-sm"><a href={`/admin/documentos/archivo/${doc.id}`} target="_blank" rel="noreferrer" className="text-accent underline">Abrir el PDF para revisarlo</a></p>}
          {doc.status !== "publicado" && (missing.length > 0 ? (
            <p className="text-sm text-muted">Para publicarlo falta: {missing.join(", ")}.</p>
          ) : twin ? (
            <p role="alert" className="rounded-card bg-red-500/10 p-3 text-sm text-red-800">{ERRORS.repetido} Está en <Link href={`/admin/documentos/${twin.id}`} className="underline">{twin.title}</Link>.</p>
          ) : (
            <form action={publishDocument} className="grid gap-3">
              <input type="hidden" name="id" value={doc.id} /><input type="hidden" name="visto" value={doc.updatedAt} />
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="revisado" required className="mt-1.5" /><span>{coa ? "Abrí el PDF y comprobé que es el certificado original de este producto y de este lote." : "Abrí el documento y comprobé que es auténtico, que se puede publicar y que no trae dosis ni instrucciones de uso en personas."}</span></label>
              <div><button className="btn-primary text-sm">Publicar</button></div>
            </form>
          ))}
          {doc.status === "desactivado" ? (
            <form action={reviewDocument}><input type="hidden" name="id" value={doc.id} /><input type="hidden" name="visto" value={doc.updatedAt} /><button className="btn-ghost text-sm">Volver a revisión</button></form>
          ) : (
            <form action={disableDocument} className="flex flex-wrap items-end gap-3 border-t pt-4">
              <input type="hidden" name="id" value={doc.id} /><input type="hidden" name="visto" value={doc.updatedAt} />
              <label className="min-w-0 grow basis-60 text-sm">Motivo para desactivarlo<input name="motivo" required minLength={3} maxLength={300} placeholder="Lote equivocado, documento vencido…" className="field" /></label>
              <button className="btn-ghost text-sm">Desactivar</button>
            </form>
          )}
        </section>
      )}

      {versions.length > 0 && doc && (
        <section aria-labelledby="h-versiones" className="mt-8">
          <h2 id="h-versiones" className="font-display text-xl font-bold">Versiones del archivo</h2>
          <ul className="mt-3 divide-y rounded-card border bg-surface text-sm">
            {versions.map((v) => (
              <li key={v.version} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                <a href={`/admin/documentos/archivo/${doc.id}?v=${v.version}`} target="_blank" rel="noreferrer" className="font-semibold text-accent underline">Versión {v.version}</a>
                <span className="text-muted">{stamp(v.at)} · {v.actorName} · {Math.max(1, Math.round(v.size / 1024)).toLocaleString("es-CL")} KB</span>
                {v.version === doc.version && <span className="text-xs font-semibold">Vigente</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {history.length > 0 && (
        <section aria-labelledby="h-historial" className="mt-8">
          <h2 id="h-historial" className="font-display text-xl font-bold">Historial</h2>
          <ul className="mt-3 divide-y rounded-card border bg-surface text-sm">
            {history.map((h) => (
              <li key={h.id} className="px-4 py-3">
                <p>{h.summary}</p>
                {Array.isArray(h.details) && <ul className="mt-1 list-disc pl-5 text-xs text-muted">{h.details.map((x, i) => <li key={i} className="[overflow-wrap:anywhere]">{String(x)}</li>)}</ul>}
                <p className="text-xs text-muted">{stamp(h.at)} · {h.actorName}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
