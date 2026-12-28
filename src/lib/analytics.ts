// Google Analytics 4: solo estadísticas generales de navegación, con consentimiento del visitante.
// El ID va en la variable NEXT_PUBLIC_GA_ID de Vercel (Production). Sin ID, no hay Analytics, ni aviso, ni cambios en la
// política de contenido. No es secreto: es el mismo código que el sitio entrega a cada visitante.
export const GA_ID = (process.env.NEXT_PUBLIC_GA_ID ?? "").trim();

export function gaId(value = GA_ID): string | null {
  return /^G-[A-Z0-9]{4,20}$/.test(value) ? value : null;
}

// Páginas institucionales y de catálogo que se miden. Quedan fuera el carrito, el pago, la página de gracias,
// el seguimiento de pedidos, el panel y cualquier otra ruta que no esté aquí.
const MEDIDAS = ["/productos", "/categoria", "/guias", "/calculadora", "/envios", "/terminos", "/privacidad", "/documentos", "/certificados"];

export function isTracked(path: string): boolean {
  return path === "/" || MEDIDAS.some((p) => path === p || path.startsWith(`${p}/`));
}

// Dirección que se informa: solo origen + ruta. Sin parámetros (búsquedas ?q=, códigos ?ref=, ?orden=, ?pago=) ni #.
export function cleanLocation(origin: string, path: string): string {
  return `${origin}${path.split(/[?#]/)[0]}`;
}

// De dónde viene la visita: solo el sitio de origen (https://www.google.com/), nunca la dirección completa.
// Las visitas internas no se informan como origen.
export function cleanReferrer(referrer: string, origin: string): string {
  try {
    const u = new URL(referrer);
    return u.origin === origin || !/^https?:$/.test(u.protocol) ? "" : `${u.origin}/`;
  } catch {
    return "";
  }
}

export const CONSENT_KEY = "analytics-consent-v1";
export const PREFS_EVENT = "analytics-preferences";

// Orígenes que necesita Google Analytics 4 (se suman a la política de contenido solo si hay ID).
export const GA_CSP = {
  script: "https://*.googletagmanager.com",
  connect: "https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
};
