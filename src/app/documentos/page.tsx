import Link from "next/link";
import type { Metadata } from "next";
import { getProducts } from "@/lib/catalog";
import { showCertificates } from "@/lib/features";
import { libraryLabel, listLibrary, plain, type LibraryKind } from "@/lib/library";
import { dayKey, fmtDayLong, isDayKey } from "@/lib/period";

export const metadata: Metadata = {
  title: "Biblioteca de documentos",
  description: "Fichas técnicas, guías de laboratorio y publicaciones de cada producto, con buscador y filtros.",
  alternates: { canonical: "/documentos" },
};
export const dynamic = "force-dynamic";

const day = (v: string) => fmtDayLong(isDayKey(v) ? v : dayKey(v));

export default async function Biblioteca({ searchParams }: { searchParams: Promise<{ q?: string; tipo?: string; producto?: string }> }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const products = await getProducts();
  const all = await listLibrary(products);
  // Solo se ofrecen los filtros que tienen algo adentro
  const kinds = (Object.keys(libraryLabel) as LibraryKind[]).filter((k) => all.some((x) => x.kind === k));
  const tipo = kinds.find((k) => k === sp.tipo);
  const withDocs = products.filter((p) => all.some((x) => x.productSlug === p.slug));
  const producto = withDocs.find((p) => p.slug === sp.producto)?.slug;
  const terms = plain(q).split(/\s+/).filter(Boolean);
  const list = all.filter((x) => {
    if ((tipo && x.kind !== tipo) || (producto && x.productSlug !== producto)) return false;
    const text = plain([x.title, x.text, x.productName, libraryLabel[x.kind]].join(" "));
    return terms.every((t) => text.includes(t));
  });

  return (
    <div className="animate-fade mx-auto max-w-5xl px-4 py-14">
      <p className="eyebrow">Documentación</p>
      <h1 className="t-page mt-3">Biblioteca de documentos</h1>
      <p className="mt-4 max-w-2xl text-muted">
        Fichas técnicas, guías y documentos de cada producto. {showCertificates() && <>Los certificados se buscan por lote en <Link href="/certificados" className="text-accent u-link">Certificados</Link>. </>}Las dudas de compra están en <Link href="/#faq" className="text-accent u-link">Preguntas frecuentes</Link>.
      </p>

      <form method="get" role="search" className="mt-8 grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <label className="text-sm">Buscar<input name="q" type="search" maxLength={80} defaultValue={q} placeholder="Producto o tema" className="field" /></label>
        <label className="text-sm">Tipo
          <select name="tipo" defaultValue={tipo ?? ""} className="field">
            <option value="">Todos</option>
            {kinds.map((k) => <option key={k} value={k}>{libraryLabel[k]}</option>)}
          </select>
        </label>
        <label className="text-sm">Producto
          <select name="producto" defaultValue={producto ?? ""} className="field">
            <option value="">Todos</option>
            {withDocs.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
          </select>
        </label>
        <button className="btn-primary text-sm">Buscar</button>
      </form>

      <p className="mt-6 text-sm text-muted" role="status">
        {list.length === 1 ? "1 documento" : `${list.length} documentos`}
        {(q || tipo || producto) && <> · <Link href="/documentos" className="text-accent u-link">Quitar filtros</Link></>}
      </p>
      {list.length === 0 ? (
        <p className="mt-4 rounded-card border bg-surface p-5">No hay documentos con esa búsqueda.</p>
      ) : (
        <ul className="mt-4 divide-y-2 rounded-card border bg-surface" data-testid="biblioteca">
          {list.map((x) => (
            <li key={x.key} className="grid gap-3 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-accent">{libraryLabel[x.kind]}</p>
                <h2 className="mt-1 font-display text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{x.title}</h2>
                {x.text && <p className="mt-1 text-sm text-muted">{x.text}</p>}
                <p className="mt-2 text-xs text-muted">
                  {[x.date && `Fecha del documento: ${day(x.date)}`, x.updated && `Actualizado: ${day(x.updated)}`, x.version && `Versión ${x.version}`].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href={x.href} {...(x.kind === "guia" ? {} : { target: "_blank", rel: "noreferrer" })} className="btn-ghost !min-h-11 !px-4 !py-2 text-sm" aria-label={`${x.external ? "Ver en su sitio" : "Ver"}: ${x.title}`}>{x.external ? "Ver en su sitio" : "Ver"}</a>
                {x.download && <a href={x.download} download className="btn-ghost !min-h-11 !px-4 !py-2 text-sm" aria-label={`Descargar ${x.title}`}>Descargar</a>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-xs text-muted">Material para investigación en laboratorio. No indica usos ni dosis en personas y no reemplaza una autorización sanitaria.</p>
    </div>
  );
}
