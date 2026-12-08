import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { categoryHref, categoryMeta, toCategory } from "@/lib/products";
import { getSettings } from "@/lib/settings";
import { catLabel } from "@/lib/copy";
import { CatalogView } from "@/components/CatalogView";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string; orden?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = toCategory(decodeURIComponent((await params).id));
  if (!c) return {};
  const name = catLabel((await getSettings()).textos, c);
  return {
    title: `${name}: péptidos de investigación`,
    description: `${categoryMeta[c].desc} Precios en pesos con IVA incluido y despacho con seguimiento a todo Chile. Solo para uso en investigación.`,
    alternates: { canonical: categoryHref(c) },
  };
}

export default async function Categoria({ params, searchParams }: Props) {
  const c = toCategory(decodeURIComponent((await params).id));
  if (!c) notFound();
  const { q = "", orden } = await searchParams;
  return <CatalogView categoria={c} q={q} orden={orden} />;
}
