"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { catLabel } from "@/lib/copy";
import { categories, categoryHref, categoryMeta } from "@/lib/products";
import { useCart } from "./CartProvider";
import { CategoryIcon } from "./Icon";

// "Colección" del menú principal: abre la lista de categorías (solo las que tienen productos).
// En escritorio es un panel bajo el botón; en celular se despliega dentro del menú.
// Se cierra con Escape, al hacer clic fuera, al elegir una opción y al cambiar de página.
export function CollectionMenu({ onNavigate }: { onNavigate?: () => void }) {
  const { catalog, settings } = useCart();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const id = `${useId()}-colecciones`;
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);

  const visible = catalog.filter((p) => p.visible !== false);
  const present = categories
    .map((c) => ({ c, n: visible.filter((p) => p.category === c).length }))
    .filter((x) => x.n > 0);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); setOpen(false); btn.current?.focus(); }
    };
    const onDown = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown);
    return () => { document.removeEventListener("keydown", onKey, true); document.removeEventListener("pointerdown", onDown); };
  }, [open]);

  const pick = () => { setOpen(false); onNavigate?.(); };

  return (
    <div ref={wrap} className="relative lg:inline-block">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-1.5 py-3 text-left underline-offset-[5px] hover:underline lg:inline-flex lg:w-auto lg:py-0"
      >
        Colección
        <svg aria-hidden="true" viewBox="0 0 12 12" className={`h-3 w-3 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}>
          <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </button>

      <div
        id={id}
        hidden={!open}
        className="pb-3 lg:absolute lg:left-0 lg:top-[calc(100%+1.1rem)] lg:z-50 lg:w-[24rem] lg:rounded-card lg:border-2 lg:border-fg lg:bg-bg lg:p-3 lg:text-fg lg:shadow-[0_12px_32px_-12px_rgb(0_0_0/0.25)]"
      >
        <p className="hidden px-1 pb-2 pt-1 font-mono text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-muted lg:block">Elige una categoría</p>
        <ul className="grid gap-2">
          {present.map(({ c, n }) => {
            const href = categoryHref(c);
            const here = pathname === href;
            return (
              <li key={c}>
                <Link
                  href={href}
                  onClick={pick}
                  aria-current={here ? "page" : undefined}
                  style={{ "--cat": categoryMeta[c].color } as CSSProperties}
                  className="group/item relative flex items-center gap-3 overflow-hidden rounded-btn border-2 border-fg/15 bg-surface py-3 pl-5 pr-3 transition-colors hover:border-fg focus-visible:border-fg aria-[current=page]:border-accent aria-[current=page]:bg-[#e6f5fb]"
                >
                  <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5 bg-[var(--cat)]" />
                  <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-btn border-2 border-fg/10 bg-[color-mix(in_oklab,var(--cat)_22%,white)] text-fg">
                    <CategoryIcon c={c} size={22} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-base font-semibold leading-tight">{catLabel(settings.textos, c)}</span>
                      {here && <span className="rounded-full bg-accent px-2 py-0.5 font-mono text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-on-accent">Estás aquí</span>}
                    </span>
                    <span className="mt-1 block text-[0.8125rem] font-normal leading-snug text-muted">{categoryMeta[c].blurb}</span>
                  </span>
                  <span className="shrink-0 rounded-full border-2 border-fg/15 px-2 py-0.5 font-mono text-xs font-semibold">{n}<span className="sr-only"> {n === 1 ? "producto" : "productos"}</span></span>
                  <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-btn bg-fg/5 text-lg transition-colors group-hover/item:bg-accent group-hover/item:text-on-accent">→</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <Link
          href="/productos"
          onClick={pick}
          aria-current={pathname === "/productos" ? "page" : undefined}
          className="btn-primary mt-3 w-full justify-between"
        >
          Ver todo el catálogo <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}
