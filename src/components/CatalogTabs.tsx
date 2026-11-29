"use client";

import { useState } from "react";
import { catalogSorts, categories, categoryMeta, sortProducts, type CatalogSort, type Category, type Product } from "@/lib/products";
import { useT } from "./T";
import { ProductCard } from "./ProductCard";

// Colección con filtro por línea de investigación y orden, en la misma sección (sin ir a otra página).
export function CatalogTabs({ products }: { products: Product[] }) {
  const [active, setActive] = useState<Category | "Todos">("Todos");
  const [sort, setSort] = useState<CatalogSort>("destacados");
  const t = useT();
  const name = (c: Category | "Todos") => (c === "Todos" ? c : t(`categoria.${c}`));

  const present = categories.filter((c) => products.some((p) => p.category === c));
  const filtered = active === "Todos" ? products : products.filter((p) => p.category === active);
  const list = sortProducts(filtered, sort);

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <ul className="flex flex-wrap gap-2">
          {(["Todos", ...present] as const).map((c) => {
            const on = c === active;
            return (
              <li key={c}>
                <button
                  onClick={() => setActive(c)}
                  aria-pressed={on}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors ${
                    on ? "border-accent bg-accent text-on-accent" : "bg-surface hover:border-fg/40"
                  }`}
                >
                  {name(c)}
                  <span className={`font-mono text-xs ${on ? "opacity-70" : "text-muted"}`} aria-hidden="true">{c === "Todos" ? products.length : products.filter((p) => p.category === c).length}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <label className="flex items-center gap-3 text-sm text-muted">
          <span>Ordenar</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as CatalogSort)} className="field mt-0! w-auto py-2 text-sm" aria-label="Ordenar productos">
            {catalogSorts.map((o) => <option key={o.id} value={o.id} className="bg-surface">{o.label}</option>)}
          </select>
        </label>
      </div>
      <p className="-mt-4 text-sm text-muted" aria-live="polite">
        <span className="font-semibold text-fg">{list.length}</span> {list.length === 1 ? "producto" : "productos"}
        {active !== "Todos" && <> en {name(active)}. {categoryMeta[active].desc}</>}
      </p>
      {list.length === 0 && <p className="text-muted">No hay productos en esta línea por ahora. Escríbenos y te avisamos cuando lleguen.</p>}
      <div key={`${active}-${sort}`} className="animate-fade grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3" data-testid="catalogo-portada">
        {list.map((p, i) => <ProductCard key={p.slug} product={p} index={i} />)}
      </div>
    </div>
  );
}
