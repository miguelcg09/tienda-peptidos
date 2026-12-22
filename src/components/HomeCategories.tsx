import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { categories, categoryMeta, type Category, type Product } from "@/lib/products";
import { catLabel, type Textos } from "@/lib/copy";

// Íconos de línea propios por categoría (sin moléculas ni hexágonos, por la regla de marca).
const icons: Record<Category, ReactNode> = {
  regeneracion: (
    <>
      <path d="M20 12a8 8 0 0 1-14.3 4.9" />
      <path d="M4 12A8 8 0 0 1 18.3 7.1" />
      <path d="M18.5 3v4.3h-4.3" />
      <path d="M5.5 21v-4.3h4.3" />
      <path d="M12 9v6M9 12h6" />
    </>
  ),
  metabolico: (
    <>
      <path d="M5 19a7 7 0 1 1 14 0" />
      <path d="M12 19l3.5-5.5" />
      <circle cx="12" cy="19" r="1.2" />
      <path d="M5 19H3M21 19h-2M12 9V7M7 11.2 5.7 9.9M17 11.2l1.3-1.3" />
    </>
  ),
  "eje-gh": <path d="M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6z" />,
  cognicion: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" />
      <path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3" />
    </>
  ),
  insumos: (
    <>
      <path d="M9 2.5h6M10 2.5v4h4v-4" />
      <rect x="8" y="6.5" width="8" height="15" rx="2" />
      <path d="M8 12h8" />
      <path d="M12 15.2c-.9 1.2-1.3 1.9-1.3 2.5a1.3 1.3 0 0 0 2.6 0c0-.6-.4-1.3-1.3-2.5z" />
    </>
  ),
};

// "Encuentra por categoría": un acceso por línea de investigación con su ícono grande,
// en el mismo color de categoría que usan las tarjetas de producto.
// Solo se muestran las categorías que tienen productos publicados.
export function HomeCategories({ products, textos }: { products: Product[]; textos?: Textos }) {
  const count = (c: Category) => products.filter((p) => p.category === c).length;
  const shown = categories.filter((c) => count(c) > 0);
  if (!shown.length) return null;
  const cols = ["", "lg:grid-cols-1", "lg:grid-cols-2", "lg:grid-cols-3", "lg:grid-cols-4", "lg:grid-cols-5"][shown.length];
  return (
    <section id="categorias" aria-labelledby="titulo-categorias" className="scroll-mt-4">
      <div className="mx-auto max-w-[1280px] px-4 pt-16 md:px-12 md:pt-24">
        <div data-reveal className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <div>
            <p className="eyebrow">Líneas de investigación</p>
            <h2 id="titulo-categorias" className="mt-4 font-display text-[clamp(1.9rem,3.8vw,3rem)] font-semibold leading-[1.02] tracking-[-0.035em]">
              Encuentra por categoría
            </h2>
          </div>
          <Link href="/productos" className="inline-flex min-h-11 items-center text-sm font-medium u-link">Ver todos los productos</Link>
        </div>
        <ul className={`mt-8 grid grid-cols-2 md:mt-10 gap-3 sm:gap-4 ${cols}`} data-testid="categorias-portada">
          {shown.map((c, i) => {
            const n = count(c);
            const name = catLabel(textos, c);
            const inner = (
              <>
                <span aria-hidden="true" className="grid size-[4.75rem] place-items-center rounded-full border-2 border-[var(--cat)] bg-[color-mix(in_oklab,var(--cat)_28%,white)] text-fg transition-transform duration-200 group-hover:scale-105 sm:size-24 motion-reduce:transition-none">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className="size-10 sm:size-12">
                    {icons[c]}
                  </svg>
                </span>
                <span className="text-lg font-semibold leading-tight tracking-tight">{name}</span>
                <span className="text-sm text-muted">{n} {n === 1 ? "producto" : "productos"}</span>
                <span aria-hidden="true" className="mt-auto pt-1 text-sm font-semibold text-accent">Ver →</span>
              </>
            );
            const box = "group flex h-full flex-col items-center gap-3 rounded-card border-2 border-b-4 border-b-[var(--cat)] bg-surface px-3 pb-5 pt-6 text-center sm:px-5 sm:pt-7";
            return (
              <li key={c} data-reveal={i} style={{ "--cat": categoryMeta[c].color } as CSSProperties} className={shown.length % 2 === 1 && i === shown.length - 1 ? "col-span-2 lg:col-span-1" : ""}>
                <Link href={`/categoria/${c}`} className={`${box} transition-colors hover:border-fg/40`}>{inner}</Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
