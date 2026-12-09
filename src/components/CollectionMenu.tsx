"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { catLabel } from "@/lib/copy";
import { categories, categoryHref, categoryMeta } from "@/lib/products";
import { useCart } from "./CartProvider";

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
  const current = (href: string) => (pathname === href ? "page" : undefined);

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
        className="pb-3 lg:absolute lg:left-0 lg:top-[calc(100%+1.1rem)] lg:z-50 lg:w-[22rem] lg:rounded-card lg:border-2 lg:border-fg lg:bg-bg lg:p-2 lg:pb-2 lg:text-fg lg:shadow-[0_12px_32px_-12px_rgb(0_0_0/0.25)]"
      >
        <ul className="space-y-0.5">
          {present.map(({ c, n }) => {
            const href = categoryHref(c);
            return (
              <li key={c}>
                <Link
                  href={href}
                  onClick={pick}
                  aria-current={current(href)}
                  className="group/item flex items-start gap-3 rounded-btn px-3 py-2.5 transition-colors hover:bg-surface-2 aria-[current=page]:bg-surface-2"
                >
                  <span aria-hidden="true" className="mt-[0.4em] h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ background: categoryMeta[c].color }} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold group-hover/item:text-accent">{catLabel(settings.textos, c)}</span>
                      <span className="font-mono text-xs text-muted">{n}<span className="sr-only"> {n === 1 ? "producto" : "productos"}</span></span>
                    </span>
                    <span className="mt-0.5 block text-[0.8125rem] font-normal leading-snug text-muted">{categoryMeta[c].blurb}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <Link
          href="/productos"
          onClick={pick}
          className="mt-1 flex items-center justify-between rounded-btn border-t-2 px-3 pb-1.5 pt-3 text-sm font-semibold text-accent hover:underline lg:mt-2"
        >
          Ver todo el catálogo <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}
