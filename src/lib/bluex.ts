// Calculadora de envío Blue Express (tarifa Pyme, talla XS hasta 0,5 kg, valores con IVA), saliendo desde Santiago.
// Zonas del tarifario: Santiago (parte de la R.M.), Centro (Atacama a Los Lagos) y Extremo (norte grande, Aysén y Magallanes).
export type BluexZone = "santiago" | "centro" | "extremo";
export type BluexSettings = {
  active: boolean; // true = el checkout ofrece Blue Express a domicilio y en Punto Blue Express, con precio por zona
  home: [number, number, number]; // a domicilio: [misma zona Santiago, Santiago → Centro, Santiago → Extremo]
  point: [number, number, number]; // retiro en Punto Blue Express o Copec, mismas zonas
  outside: string[]; // comunas de la R.M. que Blue Express no cuenta en la zona Santiago (pagan tarifa Centro)
};

export const bluexDefault: BluexSettings = {
  active: false,
  home: [3100, 4300, 5200],
  point: [2600, 3800, 4700],
  outside: [],
};

export const BLUEX_EXTREMO = ["Arica y Parinacota", "Tarapacá", "Antofagasta", "Aysén", "Magallanes"];
export const zoneLabel: Record<BluexZone, string> = { santiago: "Santiago", centro: "zona Centro", extremo: "zona Extremo" };

export function bluexZone(b: Pick<BluexSettings, "outside">, region: string | undefined, comuna: string | undefined): BluexZone {
  if (region && BLUEX_EXTREMO.includes(region)) return "extremo";
  if (region === "Metropolitana") return comuna && (b.outside ?? []).includes(comuna) ? "centro" : "santiago";
  return "centro";
}

const idx: Record<BluexZone, number> = { santiago: 0, centro: 1, extremo: 2 };
export function bluexPrice(b: BluexSettings, point: boolean, region: string | undefined, comuna: string | undefined) {
  const t = point ? b.point : b.home;
  return t[idx[bluexZone(b, region, comuna)]] ?? 0;
}
