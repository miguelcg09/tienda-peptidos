import type { MetadataRoute } from "next";
import { publicUrl } from "@/lib/site";

const base = publicUrl();

// Carrito, pago y seguimiento llevan «noindex»: para que un buscador lo lea, no pueden estar bloqueadas aquí.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api"] },
    sitemap: `${base}/sitemap.xml`,
  };
}
