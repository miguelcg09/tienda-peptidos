import type { NextConfig } from "next";
import { TAWK_CSP, tawkSrc } from "./src/lib/chat";
import { GA_CSP, gaId } from "./src/lib/analytics";

// Política de contenido: la tienda solo carga código y estilos propios. Los scripts y estilos "inline" siguen
// permitidos porque Next los usa para arrancar cada página (cerrarlos exigiría generar cada página en cada visita
// y la tienda se volvería más lenta). Aun así bloquea poner la tienda dentro de otra página, cambiar la base de
// los enlaces, enviar formularios a otros sitios, plugins y conexiones a servidores ajenos. Las fotos de producto
// pueden venir de cualquier https (se pegan por enlace en el panel); los mapas, de OpenStreetMap.
// Solo en producción: el modo de desarrollo de Next necesita eval y websockets.
// Con chat en vivo (src/lib/chat.ts) se suman los orígenes de Tawk.to; sin chat, la política queda igual que antes.
const chat = tawkSrc() ? TAWK_CSP : null;
const plus = (k: keyof typeof TAWK_CSP) => (chat ? ` ${chat[k]}` : "");
// Con Google Analytics 4 (NEXT_PUBLIC_GA_ID, ver src/lib/analytics.ts) se suman sus orígenes; sin ID, nada cambia.
const ga = gaId() ? GA_CSP : null;
const gaPlus = (k: keyof typeof GA_CSP) => (ga ? ` ${ga[k]}` : "");
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${plus("script")}${gaPlus("script")}`,
  `style-src 'self' 'unsafe-inline'${plus("style")}`,
  "img-src 'self' data: blob: https:",
  `font-src 'self' data:${plus("font")}`,
  `connect-src 'self'${plus("connect")}${gaPlus("connect")}`,
  chat ? `frame-src ${chat.frame}` : "frame-src 'none'",
  ...(chat ? [`media-src 'self' ${chat.media}`] : []),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  // Paquetes nativos/WASM que deben cargarse en Node, no empaquetarse.
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  poweredByHeader: false,
  // Los PDF se suben desde el panel (hasta 4 MB, ver src/lib/documents.ts). El límite de Next es 1 MB y el de Vercel, 4,5 MB.
  experimental: { serverActions: { bodySizeLimit: "4.4mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // La ubicación solo se usa en el checkout, con el botón "Usar mi ubicación".
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
          // Solo https durante dos años (sin subdominios ni lista de precarga: no se pueden deshacer fácil).
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        ],
      },
      // Todas las páginas llevan la política de contenido; los PDF no, porque hay visores que se la aplican a sí mismos y no abren.
      ...(process.env.NODE_ENV === "production" ? [{ source: "/((?!fichas/|(?:admin/)?documentos/archivo/).*)", headers: [{ key: "Content-Security-Policy", value: csp }] }] : []),
      // Fotos, logos e íconos: se reutilizan un día sin volver a preguntar. Al reemplazar una foto con el mismo nombre, el
      // cambio puede tardar hasta un día en verse en un navegador que ya la tenía.
      ...["fotos", "brand", "icons"].map((dir) => ({ source: `/${dir}/:path*`, headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] })),
      // El panel y las APIs no deben aparecer en buscadores.
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/api/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    ];
  },
};

export default nextConfig;
