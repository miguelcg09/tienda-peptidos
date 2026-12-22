import Link from "next/link";
import { requirePage } from "@/lib/admin";
import { getProducts } from "@/lib/catalog";
import { listDocuments } from "@/lib/documents";
import { documentKinds, isKind, kindLabel, statusLabel, statusTone } from "@/lib/document-kinds";
import { showCertificates } from "@/lib/features";
import { fmtDayLong } from "@/lib/period";

export const dynamic = "force-dynamic";

export default async function Documentos({ searchParams }: { searchParams: Promise<{ tipo?: string; producto?: string }> }) {
  await requirePage();
  const { tipo, producto } = await searchParams;
  const [all, products] = await Promise.all([listDocuments(), getProducts({ includeHidden: true })]);
  const names = new Map(products.map((p) => [p.slug, p.name]));
  const docs = all.filter((d) => (!isKind(tipo) || d.kind === tipo) && (!producto || d.productSlug === producto));
  const withCoa = new Set(all.filter((d) => d.kind === "coa" && d.status === "publicado").map((d) => d.productSlug));
  const certs = showCertificates();
  const missing = !certs ? [] : products.filter((p) => p.visible && p.category !== "insumos" && !withCoa.has(p.slug) && !p.coaUrl);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Documentos</h1>
          <p className="mt-1 text-sm text-muted">Publicaciones, documentos del fabricante y otros PDF. En la tienda solo se ven los publicados.</p>
        </div>
        <Link href="/admin/documentos/nuevo" className="btn-primary text-sm">+ Nuevo documento</Link>
      </div>

      {missing.length > 0 && (
        <p className="mt-6 rounded-card border bg-surface p-4 text-sm">
          <strong>Sin certificado publicado ({missing.length}):</strong> <span className="text-muted">{missing.map((p) => p.name).join(", ")}. La tienda lo indica así en Certificados.</span>
        </p>
      )}

      <form method="get" className="mt-6 flex flex-wrap items-end gap-3">
        <label className="min-w-0 grow basis-40 text-sm sm:grow-0">Tipo
          <select name="tipo" defaultValue={isKind(tipo) ? tipo : ""} className="field">
            <option value="">Todos</option>
            {documentKinds.filter((k) => certs || k !== "coa").map((k) => <option key={k} value={k}>{kindLabel[k]}</option>)}
          </select>
        </label>
        <label className="min-w-0 grow basis-40 text-sm sm:grow-0">Producto
          <select name="producto" defaultValue={producto ?? ""} className="field">
            <option value="">Todos</option>
            {products.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
          </select>
        </label>
        <button className="btn-ghost text-sm">Filtrar</button>
      </form>

      {docs.length === 0 ? (
        <p className="mt-8 text-muted">{all.length === 0 ? "Todavía no hay documentos. Sube el primero con «Nuevo documento»." : "Ningún documento calza con el filtro."}</p>
      ) : (
        <ul className="mt-6 divide-y-2 rounded-card border bg-surface">
          {docs.map((d) => (
            <li key={d.id}>
              <Link href={`/admin/documentos/${d.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4 text-sm hover:bg-surface-2">
                <span className="min-w-0 grow basis-60">
                  <span className="block font-semibold [overflow-wrap:anywhere]">{d.title}</span>
                  <span className="block text-xs text-muted">{[kindLabel[d.kind], d.productSlug && (names.get(d.productSlug) ?? d.productSlug), d.lot && `lote ${d.lot}`, d.docDate && fmtDayLong(d.docDate)].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="text-xs text-muted">{d.version > 0 ? `Versión ${d.version}` : d.url ? "Enlace" : "Sin archivo"}</span>
                <span className={`rounded-btn px-2.5 py-0.5 text-xs font-semibold ${statusTone[d.status]}`}>{statusLabel[d.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
