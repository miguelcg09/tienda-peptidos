import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { categoryHref, toCategory } from "@/lib/products";
import { CatalogView } from "@/components/CatalogView";

export const metadata: Metadata = {
  title: "Productos",
  description: "Catálogo de péptidos de investigación. Precios en pesos con IVA incluido y despacho con seguimiento a todo Chile.",
  alternates: { canonical: "/productos" },
};

export default async function Productos({ searchParams }: { searchParams: Promise<{ categoria?: string; q?: string; orden?: string }> }) {
  const { categoria: raw, q = "", orden } = await searchParams;
  // Los enlaces antiguos /productos?categoria=… pasan a la página propia de la categoría (acepta id y nombres anteriores)
  const categoria = toCategory(raw);
  if (categoria) {
    const rest = new URLSearchParams({ ...(q ? { q } : {}), ...(orden ? { orden } : {}) }).toString();
    permanentRedirect(`${categoryHref(categoria)}${rest ? `?${rest}` : ""}`);
  }
  return <CatalogView q={q} orden={orden} />;
}
