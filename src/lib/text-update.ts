import "server-only";
import { query, transaction } from "./db";

// Actualización única de textos pedida por la tienda el 2026-12-21: los legales y cuatro textos guardados en el panel
// tapaban los nuevos (48 horas, retracto de 10 días corridos, tarjeta y transferencia). Se borran esas copias para que
// rijan los textos del código, se guarda la razón social y se corrige el agua a 3 ml. Lo anterior queda completo en
// Auditoría. Después de esto el panel manda igual que siempre. No corre en vistas previas, que comparten la base.
const MARK = "textos_2026_12_21";
const LEGAL = ["terminos", "envios", "privacidad", "legalUpdated"];
const COPIES = ["inicio.p4.titulo", "inicio.p4.texto", "faq.3.a", "faq.6.a"];
const WATER = "agua-bacteriostatica";

const unwrap = (value: unknown) => ((typeof value === "string" ? JSON.parse(value) : value) as { v: unknown }).v;

export async function applyTextUpdate() {
  if (process.env.VERCEL_ENV === "preview") return;
  const done = await query("SELECT 1 AS x FROM settings WHERE key = $1", [MARK]);
  if (done.length > 0) return;
  await transaction(async () => {
    // La marca va primero: si dos servidores arrancan a la vez, solo uno sigue.
    const mine = await query("INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING RETURNING key", [MARK, JSON.stringify({ v: 1 })]);
    if (mine.length === 0) return;

    const rows = await query<{ key: string; value: unknown }>("SELECT key, value FROM settings WHERE key = ANY($1::text[]) FOR UPDATE", [[...LEGAL, "legalName", "textos"]]);
    const before: Record<string, unknown> = Object.fromEntries(rows.map((r) => [r.key, unwrap(r.value)]));
    const water = await query("SELECT short, description, form FROM products WHERE slug = $1", [WATER]);

    await query("DELETE FROM settings WHERE key = ANY($1::text[])", [LEGAL]);
    await query("INSERT INTO settings (key, value) VALUES ('legalName', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify({ v: "JJE SpA" })]);
    if (before.textos && typeof before.textos === "object") {
      const textos = Object.fromEntries(Object.entries(before.textos).filter(([k]) => !COPIES.includes(k)));
      await query("UPDATE settings SET value = $1 WHERE key = 'textos'", [JSON.stringify({ v: textos })]);
    }
    await query(
      `UPDATE products SET short = replace(short, '10 ml', '3 ml'), description = replace(description, '10 ml', '3 ml'), form = replace(form, '10 ml', '3 ml') WHERE slug = $1`,
      [WATER],
    );
    await query("INSERT INTO audit_log (actor_name, action, entity, summary, details) VALUES ('Sistema', 'textos.guardar', 'ajustes', $1, $2)", [
      "Actualizó términos, envíos, privacidad, plazos, razón social y agua de 3 ml, a pedido de la tienda. Los textos anteriores quedan en el detalle.",
      JSON.stringify({ antes: before, agua: water[0] ?? null }),
    ]);
  });
}
