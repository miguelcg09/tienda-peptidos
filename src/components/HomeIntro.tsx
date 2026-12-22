import type { Product } from "@/lib/products";

// Presentación al inicio de la portada: banner petróleo con el titular, dos botones, tres datos de compra y tres
// viales en abanico. Los textos se editan en Panel › Textos › Presentación. Los viales salen del catálogo: destacados
// primero, con precio, foto y stock.
// Retatrutide queda fuera a propósito mientras siga la alerta del ISP sobre esas presentaciones (dic-2026).
const SKIP = /retatrutid|^ret$|^reta\b/i;

export function pickIntroProducts(products: Product[]) {
  return [...products]
    .sort((a, b) => Number(!!b.featured) - Number(!!a.featured))
    .filter((p) => p.imageUrl && !SKIP.test(p.name) && !SKIP.test(p.slug))
    .filter((p) => p.variants.some((v) => v.price > 0 && v.stock !== 0))
    .slice(0, 3);
}

type Props = { t: (key: string) => string; products: Product[] };

export function HomeIntro({ t, products }: Props) {
  // El primero (el más destacado) va al centro del abanico.
  const fan = products.length === 3 ? [products[1], products[0], products[2]] : products;
  const facts = [1, 2, 3].map((k) => ({ title: t(`intro.dato${k}.titulo`), text: t(`intro.dato${k}.texto`) }));
  return (
    <section aria-labelledby="titulo-intro" className="intro">
      <div className="relative mx-auto grid w-full max-w-[1280px] items-center gap-12 px-4 py-14 md:px-12 lg:grid-cols-[1.1fr_1fr] lg:py-20">
        <div className="min-w-0">
          <p className="intro-pill inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-mono text-xs font-medium uppercase tracking-[0.14em] text-white/85">
            {t("intro.antetitulo")}
          </p>
          <h1 id="titulo-intro" className="mt-6 font-display text-[clamp(2.4rem,5vw,4.5rem)] font-bold leading-[1.02] tracking-[-0.04em]">
            {t("intro.titulo")} <span className="intro-grad block">{t("intro.destacado")}</span>
          </h1>
          <p className="mt-6 max-w-[42ch] text-lg leading-relaxed text-white/80 md:text-xl">{t("intro.texto")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#coleccion" className="btn-primary !min-h-13 !px-7">
              {t("portada.boton")} <span aria-hidden="true" className="font-mono">→</span>
            </a>
            <a href="/calculadora" className="btn-ghost !min-h-13">{t("intro.boton2")}</a>
          </div>
          <dl className="mt-11 grid border-t border-white/15 sm:grid-cols-3">
            {facts.map((f, i) => (
              <div key={f.title} className={`py-3 pr-3 sm:pt-4 ${i > 0 ? "border-t border-white/15 sm:border-l sm:border-t-0 sm:pl-4" : ""}`}>
                <dt className="font-display text-[1.05rem] font-semibold tracking-[-0.01em] text-white">{f.title}</dt>
                <dd className="mt-0.5 text-sm leading-snug text-white/70">{f.text}</dd>
              </div>
            ))}
          </dl>
        </div>
        {fan.length > 0 && (
          <div className="intro-fan" aria-hidden="true">
            {fan.map((p, i) => (
              <div key={p.slug} className="intro-card">
                {fan.length === 3 && i === 1 && <span className="intro-ring" />}
                <div className="float">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.imageUrl} alt="" loading="eager" />
                </div>
                <span className="intro-tag">{p.name}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
