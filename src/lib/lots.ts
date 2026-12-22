import "server-only";
import { hasFase5, query } from "./db";

// Registro opcional de lotes y vencimientos por presentación. Es informativo: el stock sigue siendo uno por
// presentación y las ventas no se descuentan por lote.
export type Lot = { id: number; variantId: string; lot: string; expires?: string; units?: number };
type Row = { id: number; variant_id: string; lot: string; expires: string | null; units: number | null };
const toLot = (r: Row): Lot => ({ id: Number(r.id), variantId: r.variant_id, lot: r.lot, expires: r.expires ?? undefined, units: r.units == null ? undefined : Number(r.units) });

export async function listLots(): Promise<Lot[]> {
  if (!(await hasFase5())) return [];
  return (await query<Row>("SELECT * FROM lots ORDER BY COALESCE(expires, '9999'), lot")).map(toLot);
}

// Repetir un lote actualiza su vencimiento y sus unidades. Devuelve la presentación, o null si no existe.
export async function saveLot(l: Omit<Lot, "id">, actorName: string): Promise<{ slug: string; label: string } | null> {
  const [v] = await query<{ product_slug: string; name: string; label: string }>("SELECT v.product_slug, p.name, v.label FROM variants v JOIN products p ON p.slug = v.product_slug WHERE v.id = $1", [l.variantId]);
  if (!v) return null;
  await query(
    `INSERT INTO lots (variant_id, lot, expires, units, actor_name) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (variant_id, lot) DO UPDATE SET expires = EXCLUDED.expires, units = EXCLUDED.units, actor_name = EXCLUDED.actor_name`,
    [l.variantId, l.lot, l.expires ?? null, l.units ?? null, actorName],
  );
  return { slug: v.product_slug, label: `${v.name} ${v.label}` };
}

export async function deleteLot(id: number): Promise<Lot | null> {
  const [r] = await query<Row>("DELETE FROM lots WHERE id = $1 RETURNING *", [id]);
  return r ? toLot(r) : null;
}
