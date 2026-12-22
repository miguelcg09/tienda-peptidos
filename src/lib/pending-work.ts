import "server-only";
import { query } from "./db";
import type { Period } from "./period";

// Resumen del panel: lo que espera una acción del equipo hoy, y en qué estado quedaron los pedidos del período.
// Solo lee; los pedidos de prueba no cuentan.
const REAL = "COALESCE(payment_ref, '') <> 'modo-prueba'";

export type PendingWork = { toShip: number; transfers: number; cards: number; out: number; low: number };

export async function loadPendingWork(stockMin: number): Promise<PendingWork> {
  const [[o], [s]] = await Promise.all([
    query<Record<"to_ship" | "transfers" | "cards", number | string | null>>(
      `SELECT sum(CASE WHEN status = 'pagado' THEN 1 ELSE 0 END)::int AS to_ship,
              sum(CASE WHEN status = 'pendiente' AND payment_method = 'transferencia' THEN 1 ELSE 0 END)::int AS transfers,
              sum(CASE WHEN status = 'pendiente' AND payment_method <> 'transferencia' THEN 1 ELSE 0 END)::int AS cards
         FROM orders WHERE ${REAL}`,
    ),
    query<Record<"out" | "low", number | string | null>>(
      `SELECT sum(CASE WHEN v.stock = 0 THEN 1 ELSE 0 END)::int AS out,
              sum(CASE WHEN v.stock > 0 AND v.stock <= $1 THEN 1 ELSE 0 END)::int AS low
         FROM variants v JOIN products p ON p.slug = v.product_slug WHERE p.visible`,
      [stockMin],
    ),
  ]);
  const n = (v: number | string | null | undefined) => Number(v ?? 0);
  return { toShip: n(o?.to_ship), transfers: n(o?.transfers), cards: n(o?.cards), out: n(s?.out), low: n(s?.low) };
}

// Pedidos creados en el período, por estado.
export async function countByStatus(period: Period): Promise<Record<string, number>> {
  const rows = await query<{ status: string; n: number | string }>(
    `SELECT status, count(*)::int AS n FROM orders WHERE created_at >= $1 AND created_at < $2 AND ${REAL} GROUP BY status`,
    [period.from.toISOString(), period.to.toISOString()],
  );
  return Object.fromEntries(rows.map((r) => [r.status, Number(r.n)]));
}
