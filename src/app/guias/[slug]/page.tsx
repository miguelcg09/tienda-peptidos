import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { guides, guideBySlug, type GuideBlock } from "@/lib/guides";
import { publicUrl } from "@/lib/site";
import { getSettings } from "@/lib/settings";


export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = guideBySlug((await params).slug);
  if (!g) return {};
  return {
    title: g.title,
    description: g.description,
    alternates: { canonical: `/guias/${g.slug}` },
    openGraph: { type: "article", title: g.title, description: g.description, images: ["/opengraph-image"] },
  };
}

const card = "rounded-card border bg-surface p-4";

function Block({ b }: { b: GuideBlock }) {
  if ("p" in b) return <p className="mt-4 leading-relaxed">{b.p}</p>;
  if ("h" in b) return <h2 className="t-h2 mt-12">{b.h}</h2>;
  if ("ol" in b)
    return (
      <ol className="mt-5 space-y-3">
        {b.ol.map((t, i) => (
          <li key={i} className={`flex gap-4 ${card}`}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-btn bg-accent font-mono text-sm text-on-accent">{i + 1}</span>
            <span className="pt-1">{t}</span>
          </li>
        ))}
      </ol>
    );
  if ("ul" in b)
    return (
      <ul className="mt-4 list-disc space-y-2 pl-5 marker:text-accent">
        {b.ul.map((t, i) => <li key={i}>{t}</li>)}
      </ul>
    );
  if ("dl" in b)
    return (
      <dl className="mt-5 grid gap-3">
        {b.dl.map(([t, d]) => (
          <div key={t} className={card}><dt className="font-semibold">{t}</dt><dd className="mt-1 text-sm text-muted">{d}</dd></div>
        ))}
      </dl>
    );
  if ("table" in b)
    return (
      <div className="mt-5 w-0 min-w-full overflow-x-auto rounded-card border" tabIndex={0} role="region" aria-label={b.table.caption}>
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{b.table.caption}</caption>
          <thead className="bg-surface-2">
            <tr>{b.table.head.map((h, i) => <th key={i} scope="col" className="px-3 py-2 font-semibold">{h || <span className="sr-only">Característica</span>}</th>)}</tr>
          </thead>
          <tbody>
            {b.table.rows.map((r, i) => (
              <tr key={i} className="border-t align-top">
                {r.map((c, j) => j === 0
                  ? <th key={j} scope="row" className="px-3 py-2 font-semibold">{c}</th>
                  : <td key={j} className="px-3 py-2 [overflow-wrap:anywhere]">{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  return <p className="mt-6 rounded-card border-l-4 border-accent bg-surface p-4 text-sm">{b.note}</p>;
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const g = guideBySlug((await params).slug);
  if (!g) notFound();
  const base = publicUrl();
  const settings = await getSettings();
  const url = `${base}/guias/${g.slug}`;
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: g.title,
        description: g.description,
        datePublished: g.updated,
        dateModified: g.updated,
        mainEntityOfPage: url,
        inLanguage: "es-CL",
        publisher: { "@type": "Organization", name: settings.name, url: base },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Inicio", item: `${base}/` },
          { "@type": "ListItem", position: 2, name: "Guías", item: `${base}/guias` },
          { "@type": "ListItem", position: 3, name: g.title, item: url },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: g.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };
  const others = guides.filter((o) => o.slug !== g.slug && !g.links.some((l) => l.href === `/guias/${o.slug}`)).slice(0, 3);

  return (
    <article className="animate-fade mx-auto max-w-3xl px-4 py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <nav aria-label="Ruta de navegación" className="mb-5 flex flex-wrap gap-2 text-sm text-muted">
        <Link href="/" className="inline-block py-1 hover:text-accent">Inicio</Link>
        <span aria-hidden className="py-1">/</span>
        <Link href="/guias" className="inline-block py-1 hover:text-accent">Guías</Link>
      </nav>
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-accent">{g.kicker} · {g.minutes} min de lectura</p>
      <h1 className="t-page mt-2">{g.title}</h1>
      <p className="mt-4 text-lg text-muted">{g.description}</p>

      <div className="mt-8">{g.body.map((b, i) => <Block key={i} b={b} />)}</div>

      <section className="mt-14" aria-labelledby="faq">
        <h2 id="faq" className="t-h2">Preguntas frecuentes</h2>
        <div className="mt-5 grid gap-3">
          {g.faqs.map((f) => (
            <details key={f.q} className={`${card} group`}>
              <summary className="cursor-pointer font-semibold">{f.q}</summary>
              <p className="mt-2 text-sm text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mt-14" aria-labelledby="sigue">
        <h2 id="sigue" className="t-h2">Sigue leyendo</h2>
        <ul className="mt-4 space-y-1">
          {g.links.map((l) => <li key={l.href}><Link href={l.href} className="inline-block py-1 text-accent hover:underline">{l.label} →</Link></li>)}
          {others.map((o) => <li key={o.slug}><Link href={`/guias/${o.slug}`} className="inline-block py-1 text-accent hover:underline">{o.title} →</Link></li>)}
        </ul>
      </section>

      <p className="mt-14 rounded-card border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-800 dark:text-amber-200">
        <strong>Solo para uso en investigación.</strong> Esta información es técnica y de manipulación de laboratorio; no describe usos, dosis ni efectos en personas. Actualizado el {new Date(g.updated + "T12:00:00").toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" })}.
      </p>
    </article>
  );
}
