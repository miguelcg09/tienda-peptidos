import type { MetadataRoute } from "next";
import { showCertificates } from "@/lib/features";
import { getProducts } from "@/lib/catalog";
import { listDocuments } from "@/lib/documents";
import { publicUrl } from "@/lib/site";
import { categories, categoryHref } from "@/lib/products";
import { guides } from "@/lib/guides";

export const dynamic = "force-dynamic";

const base = publicUrl();

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, docs] = await Promise.all([getProducts(), listDocuments({ published: true })]);
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/productos`, changeFrequency: "weekly", priority: 0.9 },
    ...categories.filter((c) => products.some((p) => p.category === c)).map((c) => ({ url: `${base}${categoryHref(c)}`, changeFrequency: "weekly" as const, priority: 0.85 })),
    ...products.map((p) => ({ url: `${base}/productos/${p.slug}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...(showCertificates() || docs.some((d) => d.kind === "coa") ? [{ url: `${base}/certificados`, changeFrequency: "weekly" as const, priority: 0.7 }] : []),
    { url: `${base}/documentos`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${base}/calculadora`, changeFrequency: "yearly", priority: 0.6 },
    { url: `${base}/guias`, changeFrequency: "monthly", priority: 0.7 },
    ...guides.map((g) => ({ url: `${base}/guias/${g.slug}`, lastModified: g.updated, changeFrequency: "monthly" as const, priority: 0.65 })),
    { url: `${base}/terminos`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/envios`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/privacidad`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/pedido`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
