import "server-only";
import { cache } from "react";
import { query } from "./db";
import { defaultSettings, type Settings } from "./config";

// `cache` reúne las lecturas de una misma visita: la página, su título y el marco piden los ajustes por separado.
// Fuera de una página (compras, avisos de pago, guardado en el panel) siempre se lee de la base.
export const getSettings = cache(readSettings);

async function readSettings(): Promise<Settings> {
  const rows = await query<{ key: string; value: unknown }>("SELECT key, value FROM settings");
  const saved: Partial<Settings> = {};
  for (const r of rows) {
    // Cada valor se guarda envuelto en { v } para que texto y números vuelvan sin ambigüedad.
    const wrapped = (typeof r.value === "string" ? JSON.parse(r.value) : r.value) as { v: unknown };
    (saved as Record<string, unknown>)[r.key] = wrapped.v;
  }
  const out = { ...defaultSettings, ...saved };
  // Decisión de la tienda (2026-12): los avisos dicen solo "no apto para consumo humano". Se limpia
  // el texto guardado antiguo ("humano o animal", "humano ni animal"); "modelos animales" no se toca.
  for (const k of ["disclaimer", "terminos", "envios", "privacidad"] as const) out[k] = withoutAnimal(out[k]);
  // Cambio de marca (2026-12): lo guardado con la marca anterior se muestra como NeoPep CL. No escribe en la base:
  // al guardar Ajustes o Textos en el panel queda grabado con el nombre nuevo.
  for (const k of ["name", "tagline", "email", "legalName", "disclaimer", "terminos", "envios", "privacidad"] as const) out[k] = withNewBrand(out[k]);
  out.textos = Object.fromEntries(Object.entries(out.textos ?? {}).map(([k, v]) => [k, typeof v === "string" ? withNewBrand(v) : v])) as Settings["textos"];
  if (out.orderPrefix === "PLCL") out.orderPrefix = "NPCL";
  return out;
}

export const withNewBrand = (t: string) =>
  typeof t !== "string" ? t : t.replace(/(?:www\.)?peplabschile\.com/gi, (m) => (m.toLowerCase().startsWith("www.") ? "www.neopepcl.com" : "neopepcl.com")).replace(/\bpep\s?labs(?:\s*(?:chile|cl))?\b/gi, "NeoPep CL");

export const withoutAnimal = (t: string) => t.replace(/\bhumanos?\s+(?:o|ni|y\/o)\s+(?:para\s+uso\s+|para\s+)?animal(es)?\b/gi, (m) => m.match(/^humanos?/i)![0]);

export async function saveSettings(patch: Partial<Settings>) {
  for (const [key, value] of Object.entries(patch)) {
    await query(
      "INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
      [key, JSON.stringify({ v: value })],
    );
  }
}
