// Valores por defecto de la tienda. Los reales se editan en /admin/ajustes y se guardan en la base de datos.
import type { Textos } from "./copy";
import { bluexDefault, bluexPrice, type BluexSettings } from "./bluex";
import { enviosDefault, legalUpdatedDefault, privacidadDefault, terminosDefault } from "./legal";

export type Settings = {
  name: string;
  tagline: string;
  email: string;
  whatsapp: string;
  shippingCost: number; // CLP
  freeShippingFrom: number; // CLP
  reviewRewardPct: number; // % de descuento que recibe quien deja una reseña cuando se publica; 0 = sin premio
  minOrder: number; // compra mínima en CLP (subtotal de productos); 0 = sin mínimo
  shippingByRegion: Record<string, number>; // costo de envío por región (CLP); la región que falte usa shippingCost
  couriers: Courier[]; // opciones de despacho que elige el cliente (ninguna activa = sin selector)
  bluex: BluexSettings; // calculadora Blue Express por zona (si está activa reemplaza región y couriers)
  trackingUrl: string; // enlace de seguimiento del courier con {n} donde va el número (vacío = sin botón)
  shippingNote: string; // línea de despacho en la ficha (plazos, couriers)
  palette: string; // id de la paleta de colores (ver src/lib/palettes.ts)
  disclaimer: string;
  legalName: string; // razón social o nombre del vendedor (aparece en los textos legales y el pie)
  legalRut: string;
  legalAddress: string;
  legalUpdated: string; // fecha de vigencia que muestran los documentos legales
  terminos: string; // texto plano; las líneas en blanco separan párrafos, "## " inicia un título, "- " una lista
  envios: string; // política de envíos y devoluciones, mismo formato
  privacidad: string; // política de privacidad, mismo formato
  instagram: string; // usuario o enlace de Instagram (opcional)
  // Pago por transferencia: si hay cuenta y titular, el checkout ofrece la opción
  bankName: string;
  bankAccountType: string;
  bankAccount: string;
  bankHolder: string;
  bankRut: string;
  bankEmail: string; // correo al que el cliente envía el comprobante
  orderPrefix: string; // letras antes del número de pedido (p. ej. "GP" → GP-M3K2…)
  stockMinimo: number; // alerta interna: presentaciones con este stock o menos
  soloAutorizados: boolean; // vender solo productos con autorización verificada (ver src/lib/regulatory.ts)
  textos: Textos; // textos fijos del sitio cambiados en /admin/textos (solo los que difieren del de fábrica)
};

// Opción de despacho: su costo es el de la región más el recargo (puede ser negativo, p. ej. retiro en sucursal).
export type Courier = { id: string; name: string; note: string; extra: number; pickup: boolean; active: boolean };
export const courierSlots: Courier[] = [
  { id: "starken", name: "Starken", note: "2 a 4 días hábiles", extra: 0, pickup: false, active: false },
  { id: "bluex", name: "Blue Express", note: "2 a 4 días hábiles", extra: 0, pickup: false, active: false },
  { id: "chilexpress", name: "Chilexpress", note: "1 a 3 días hábiles", extra: 0, pickup: false, active: false },
  { id: "retiro", name: "Retiro en sucursal", note: "Retiras en la sucursal del courier que elijas", extra: 0, pickup: true, active: false },
];

// Medios de pago disponibles (se calculan en el servidor a partir del entorno y los ajustes).
export type PaymentOptions = { card: boolean; test: boolean; transfer: boolean };
// Prefijo de pedido: solo letras y números, en mayúsculas, de 1 a 6 caracteres (por defecto NPCL).
export const cleanOrderPrefix = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) || "NPCL";
export const hasBankData = (s: Pick<Settings, "bankAccount" | "bankHolder">) => Boolean(s.bankAccount.trim() && s.bankHolder.trim());

// Lo que reciben los componentes de cliente: sin los textos legales largos ni los datos legales del
// vendedor (así no quedan en el código de cada página; los textos legales se arman en el servidor).
export type StoreSettings = Omit<Settings, "terminos" | "envios" | "privacidad" | "stockMinimo" | "soloAutorizados" | "legalName" | "legalRut" | "legalAddress"> & { payments: PaymentOptions };
export const toStoreSettings = ({ terminos: _t, envios: _e, privacidad: _p, stockMinimo: _m, soloAutorizados: _a, legalName: _n, legalRut: _r, legalAddress: _d, ...rest }: Settings, payments: PaymentOptions): StoreSettings => ({ ...rest, payments });

export const defaultSettings: Settings = {
  name: "NeoPep CL",
  tagline: "Péptidos de investigación",
  email: "contacto@neopepcl.com",
  whatsapp: "+56 9 0000 0000",
  shippingCost: 4990,
  freeShippingFrom: 80000,
  shippingByRegion: {},
  couriers: courierSlots,
  bluex: bluexDefault,
  trackingUrl: "",
  minOrder: 0,
  reviewRewardPct: 5,
  shippingNote: "Despachamos el mismo día hábil si compras antes de las 16:00 · Envío con seguimiento a todo Chile",
  palette: "vitrina",
  disclaimer:
    "Todos los productos se venden exclusivamente para investigación in vitro y uso de laboratorio. No aptos para consumo humano ni para uso diagnóstico o terapéutico.",
  legalName: "JJE SpA",
  legalRut: "",
  legalAddress: "",
  instagram: "",
  bankName: "",
  bankAccountType: "Cuenta corriente",
  bankAccount: "",
  bankHolder: "",
  bankRut: "",
  bankEmail: "",
  orderPrefix: "NPCL",
  stockMinimo: 5,
  soloAutorizados: false,
  legalUpdated: legalUpdatedDefault,
  terminos: terminosDefault,
  envios: enviosDefault,
  privacidad: privacidadDefault,
  textos: {},
};

// Compatibilidad con código antiguo: usar getSettings() en el servidor o useStore().settings en el cliente.
export const store = defaultSettings;
export const RESEARCH_DISCLAIMER = defaultSettings.disclaimer;

// Costo de envío según la región (o el costo general si la región no tiene uno propio); gratis sobre el umbral.
export function shippingFor(s: Pick<Settings, "shippingCost" | "freeShippingFrom" | "shippingByRegion">, region: string | undefined, amount: number) {
  if (amount <= 0 || amount >= s.freeShippingFrom) return 0;
  const own = region ? s.shippingByRegion?.[region] : undefined;
  return typeof own === "number" && own >= 0 ? own : s.shippingCost;
}

// Opciones de despacho activas (en el orden fijo de courierSlots, con lo guardado en ajustes encima).
// Con la calculadora Blue Express activa, solo se ofrecen sus dos modalidades.
export const BLUEX_HOME: Courier = { id: "bluex-casa", name: "Blue Express a domicilio", note: "Llega a tu dirección · 1 a 5 días hábiles", extra: 0, pickup: false, active: true };
export const BLUEX_POINT: Courier = { id: "bluex-punto", name: "Retiro en Punto Blue Express", note: "Retiras en un Punto Blue Express o estación Copec", extra: 0, pickup: true, active: true };
export function activeCouriers(s: Pick<Settings, "couriers" | "bluex">): Courier[] {
  if (s.bluex?.active) return [BLUEX_HOME, BLUEX_POINT];
  return courierSlots.map((d) => ({ ...d, ...(s.couriers ?? []).find((c) => c.id === d.id) })).filter((c) => c.active && c.name.trim());
}

type CostSettings = Pick<Settings, "shippingCost" | "freeShippingFrom" | "shippingByRegion" | "bluex">;
// Costo de una opción de despacho: Blue Express por zona (región y comuna), o el de la región más su recargo; gratis sobre el umbral.
export function courierCost(s: CostSettings, c: Courier | undefined, region: string | undefined, amount: number, comuna?: string) {
  if (s.bluex?.active) {
    if (amount <= 0 || amount >= s.freeShippingFrom) return 0;
    return bluexPrice({ ...bluexDefault, ...s.bluex }, c?.id === BLUEX_POINT.id, region, comuna);
  }
  const base = shippingFor(s, region, amount);
  if (!c || amount <= 0 || amount >= s.freeShippingFrom) return base;
  return Math.max(0, base + c.extra);
}

// Rango de costos de envío (para mostrar "desde $X" antes de elegir región).
export function shippingRange(s: Pick<Settings, "shippingCost" | "shippingByRegion" | "bluex">, regions: string[]) {
  if (s.bluex?.active) {
    const all = [...s.bluex.home, ...s.bluex.point];
    return { min: Math.min(...all), max: Math.max(...all) };
  }
  const all = regions.map((r) => (typeof s.shippingByRegion?.[r] === "number" ? s.shippingByRegion[r] : s.shippingCost));
  return { min: Math.min(...all), max: Math.max(...all) };
}

// Enlace de seguimiento del courier con el número de seguimiento puesto ({n} en el ajuste).
// Página pública de seguimiento de Blue Express (la misma que usa su plugin oficial de WooCommerce).
export const BLUEX_TRACKING = "https://www.blue.cl/seguimiento/?n_seguimiento={n}";

export function trackingLink(template: string, tracking: string | null | undefined) {
  if (!tracking) return null;
  // Sin enlace en Ajustes, o un enlace de blue.cl sin {n}: se usa Blue Express con el número puesto.
  if (!template.trim() || (/blue\.cl/i.test(template) && !template.includes("{n}"))) template = BLUEX_TRACKING;
  const url = template.includes("{n}") ? template.replaceAll("{n}", encodeURIComponent(tracking)) : template;
  return /^https:\/\//.test(url) ? url : null;
}
