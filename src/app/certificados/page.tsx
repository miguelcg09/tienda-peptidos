import Link from "next/link";
import type { Metadata } from "next";
import { getProducts } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";
import { catLabel } from "@/lib/copy";
import { showCertificates } from "@/lib/features";
import { notFound } from "next/navigation";
import { isSupply } from "@/lib/products";
import { listDocuments } from "@/lib/documents";
import { documentHref } from "@/lib/document-kinds";
import { plain } from "@/lib/library";

export const metadata: Metadata = {
  title: "Certificados de análisis por lote",
  description: "Busca por producto, presentación o número de lote los certificados de análisis publicados.",
  alternates: { canonical: "/certificados" },
};
export const dynamic = "force-dynamic";

type Cert = { key: string; lot?: string; variant?: string; date?: string; lab?: string; manufacturer?: string; results?: string; href: string; download?: string };

const fmt = (d?: string) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" }) : "—");

export default async function Certificados({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  if (!showCertificates()) notFound();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const [products, settings, docs] = await Promise.all([getProducts(), getSettings(), listDocuments({ published: true })]);
  const term = plain(q.trim());
  const has = (v?: string) => Boolean(v && plain(v).includes(term));

  const list = products
    .filter((p) => !isSupply(p))
    .map((p) => {
      const certs: Cert[] = docs.filter((d) => d.kind === "coa" && d.productSlug === p.slug).map((d) => ({
        key: `d${d.id}`, lot: d.lot, variant: p.variants.find((v) => v.id === d.variantId)?.label, date: d.docDate, lab: d.lab, manufacturer: d.manufacturer, results: d.results, href: documentHref(d), download: `${documentHref(d)}?descargar=1`,
      }));
      // Certificado cargado como enlace en la ficha del producto (forma anterior)
      if (p.coaUrl) certs.push({ key: "enlace", lot: p.lot, date: p.lotDate, href: p.coaUrl });
      // Si la búsqueda es del producto o de una presentación se muestran todos; si es de un lote, solo ese lote
      const whole = !term || has(p.name) || has(p.cas);
      return { p, certs: whole ? certs : certs.filter((c) => has(c.lot) || has(c.variant) || (!c.variant && p.variants.some((v) => has(v.label)))), whole: whole || p.variants.some((v) => has(v.label)) };
    })
    .filter((x) => x.whole || x.certs.length > 0)
    // Primero los que tienen certificado
    .sort((a, b) => Number(b.certs.length > 0) - Number(a.certs.length > 0));

  return (
    <div className="animate-fade mx-auto max-w-5xl px-4 py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-accent">Transparencia</p>
      <h1 className="t-page mt-2">Certificados por lote</h1>
      <p className="mt-4 max-w-2xl text-muted">
        Aquí se publican los certificados de análisis que tenemos, asociados a su producto y lote. Si un producto no tiene certificado
        publicado, lo indicamos.
      </p>

      <form method="get" className="mt-8 flex max-w-xl flex-wrap gap-2" role="search">
        <input name="q" type="search" maxLength={80} defaultValue={q} placeholder="Lote, producto o presentación" aria-label="Buscar certificado por lote, producto, presentación o CAS" className="field mt-0 min-w-0 flex-1 basis-48" />
        <button className="btn-primary text-sm">Buscar</button>
        {q && <Link href="/certificados" className="btn-ghost text-sm">Limpiar</Link>}
      </form>

      {list.length === 0 ? (
        <p className="mt-10 rounded-card border bg-surface p-5 text-sm">
          No hay un certificado publicado para «{q}». Escríbenos a <a href={`mailto:${settings.email}?subject=${encodeURIComponent(`Consulta de lote ${q}`)}`} className="text-accent u-link">{settings.email}</a> con el número impreso en tu vial y lo revisamos.
        </p>
      ) : (
        <ul className="mt-8 divide-y-2 rounded-card border bg-surface" data-testid="certificados">
          {list.map(({ p, certs }) => (
            <li key={p.slug} className="grid gap-4 p-5 text-sm [&_dd]:[overflow-wrap:anywhere]">
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-semibold"><Link href={`/productos/${p.slug}`} className="hover:text-accent">{p.name}</Link></h2>
                  <p className="text-xs text-muted">{catLabel(settings.textos, p.category)} · {p.variants.map((v) => v.label).join(" / ")}</p>
                </div>
                {certs.length === 0 && (
                  <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="font-medium">Sin certificado publicado</span>
                    <a href={`mailto:${settings.email}?subject=${encodeURIComponent(`Certificado de ${p.name}`)}`} className="inline-flex min-h-11 items-center text-accent u-link" aria-label={`Consultar por el certificado de ${p.name}`}>Consultar</a>
                  </p>
                )}
              </div>
              {certs.map((c) => (
                <div key={c.key} className="grid gap-4 border-t pt-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
                    {([["Lote", c.lot || "No indicado"], ["Presentación", c.variant], ["Analizado", c.date && fmt(c.date)], ["Laboratorio", c.lab], ["Fabricante", c.manufacturer]] as const).filter(([, v]) => v).map(([k, v]) => (
                      <div key={k} className="min-w-0"><dt className="text-xs text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>
                    ))}
                    {c.results && <div className="col-span-full"><dt className="text-xs text-muted">Resultados que declara el certificado</dt><dd className="whitespace-pre-line">{c.results}</dd></div>}
                  </dl>
                  <div className="flex flex-wrap gap-2">
                    <a href={c.href} target="_blank" rel="noreferrer" className="btn-ghost !min-h-11 !px-4 !py-2 text-sm" aria-label={`Ver certificado de ${p.name}${c.lot ? `, lote ${c.lot}` : ""}`}>Ver</a>
                    {c.download && <a href={c.download} download className="btn-ghost !min-h-11 !px-4 !py-2 text-sm" aria-label={`Descargar certificado de ${p.name}${c.lot ? `, lote ${c.lot}` : ""}`}>Descargar</a>}
                  </div>
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-xs text-muted">
        Un certificado describe solo el lote que indica y no reemplaza una autorización sanitaria. Solo para uso en investigación.
      </p>
    </div>
  );
}
