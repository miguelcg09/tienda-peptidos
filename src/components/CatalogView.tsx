import Link from "next/link";
import { UseNotice } from "./UseNotice";
import { Suspense } from "react";
import { categories, categoryHref, categoryMeta, sortProducts, toCatalogSort, type Category } from "@/lib/products";
import { SortSelect } from "@/components/SortSelect";
import { getSettings } from "@/lib/settings";
import { catLabel } from "@/lib/copy";
import { getProducts } from "@/lib/catalog";
import { ProductCard } from "@/components/ProductCard";
import { publicUrl } from "@/lib/site";

// Catálogo completo (/productos) o de una categoría (/categoria/<id>): misma vista, distinta URL para buscadores.
export async function CatalogView({ categoria, q = "", orden }: { categoria?: Category; q?: string; orden?: string }) {
  const sort = toCatalogSort(orden);
  const [products, { textos }] = await Promise.all([getProducts(), getSettings()]);
  const term = q.trim().toLowerCase();
  const list = sortProducts(products
    .filter((p) => !categoria || p.category === categoria)
    .filter((p) => !term || [p.name, p.short, p.cas ?? "", catLabel(textos, p.category)].some((t) => t.toLowerCase().includes(term))), sort);
  const present = categories.filter((c) => products.some((p) => p.category === c));
  const site = publicUrl();
  // Migas y lista de productos para buscadores en las páginas de categoría
  const jsonLd = categoria && {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Inicio", item: `${site}/` },
          { "@type": "ListItem", position: 2, name: "Productos", item: `${site}/productos` },
          { "@type": "ListItem", position: 3, name: catLabel(textos, categoria), item: `${site}${categoryHref(categoria)}` },
        ],
      },
      {
        "@type": "ItemList",
        name: catLabel(textos, categoria),
        itemListElement: list.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${site}/productos/${p.slug}`, name: p.name })),
      },
    ],
  };

  return (
    <div className="wrap py-12 md:py-16">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
      {categoria && (
        <nav aria-label="Ruta" className="mb-4 text-sm text-muted">
          <Link href="/productos" className="hover:text-fg hover:underline">Productos</Link> <span aria-hidden="true">/</span> <span aria-current="page">{catLabel(textos, categoria)}</span>
        </nav>
      )}
      <h1 className="t-page">{categoria ? catLabel(textos, categoria) : "Productos"}</h1>
      {categoria && <p className="mt-3 max-w-2xl text-muted">{categoryMeta[categoria].desc}</p>}
      <UseNotice className="mt-5 max-w-2xl" />
      <form method="get" role="search" className="mt-6 flex max-w-md gap-2">
        <input name="q" maxLength={80} defaultValue={q} placeholder="Buscar por nombre o CAS" aria-label="Buscar productos" className="field mt-0 flex-1" />
        <button className="btn-primary text-sm">Buscar</button>
      </form>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-wrap gap-2">
        <Link href="/productos" aria-current={!categoria ? "page" : undefined} className={`rounded-btn border px-4 py-1.5 text-sm ${!categoria ? "border-accent bg-accent/10 text-accent" : "hover:border-tint/30"}`}>
          Todos
        </Link>
        {present.map((c) => (
          <Link
            key={c}
            href={categoryHref(c)}
            aria-current={categoria === c ? "page" : undefined}
            className={`rounded-btn border px-4 py-1.5 text-sm ${categoria === c ? "border-accent bg-accent/10 text-accent" : "hover:border-tint/30"}`}
          >
            {catLabel(textos, c)}
          </Link>
        ))}
      </div>
        <Suspense><SortSelect value={sort} /></Suspense>
      </div>
      {list.length === 0 && <p className="mt-10 text-muted">No encontramos productos con ese criterio. <Link href="/productos" className="text-accent underline">Ver todo el catálogo</Link></p>}
      {list.length > 0 && (
        <div className="mt-10 grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {list.map((p) => <ProductCard key={p.slug} product={p} headingLevel={2} />)}
        </div>
      )}
    </div>
  );
}
