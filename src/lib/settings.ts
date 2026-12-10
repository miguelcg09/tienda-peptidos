import "server-only";
import { query } from "./db";
import { defaultSettings, type Settings } from "./config";

export async function getSettings(): Promise<Settings> {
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
  return out;
}

export const withoutAnimal = (t: string) => t.replace(/\bhumanos?\s+(?:o|ni|y\/o)\s+(?:para\s+uso\s+|para\s+)?animal(es)?\b/gi, (m) => m.match(/^humanos?/i)![0]);

export async function saveSettings(patch: Partial<Settings>) {
  for (const [key, value] of Object.entries(patch)) {
    await query(
      "INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
      [key, JSON.stringify({ v: value })],
    );
  }
}
