import "server-only";
import { query } from "./db";
import { normalizeCode } from "./coupons";
import { isSale } from "./report-calc";
import type { Period } from "./period";

// Vendedores por comisión: cada uno tiene un código que el cliente escribe en el checkout (o llega con ?ref=CÓDIGO).
// La comisión se calcula al crear el pedido sobre los productos con descuento (sin envío) y queda fija en el pedido.
export type Seller = { code: string; name: string; pct: number; active: boolean; createdAt: string };
type Row = { code: string; name: string; pct: number; active: boolean; created_at: string | Date };
const toSeller = (r: Row): Seller => ({ code: r.code, name: r.name, pct: Number(r.pct), active: Boolean(r.active), createdAt: new Date(r.created_at).toISOString() });

export const sellerCode = normalizeCode;
export const commissionFor = (pct: number, productsAfterDiscount: number) => Math.round((Math.max(0, productsAfterDiscount) * pct) / 100);

export async function listSellers() {
  return (await query<Row>("SELECT * FROM sellers ORDER BY created_at DESC")).map(toSeller);
}
export async function getSeller(code: string) {
  const [r] = await query<Row>("SELECT * FROM sellers WHERE code = $1", [sellerCode(code)]);
  return r ? toSeller(r) : null;
}
export async function activeSeller(code: string) {
  const s = await getSeller(code);
  return s && s.active ? s : null;
}
export async function saveSeller(s: { code: string; name: string; pct: number; active: boolean }) {
  await query(
    `INSERT INTO sellers (code, name, pct, active) VALUES ($1, $2, $3, $4)
     ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, pct = EXCLUDED.pct, active = EXCLUDED.active`,
    [sellerCode(s.code), s.name, s.pct, s.active],
  );
}
export async function setSellerActive(code: string, active: boolean) {
  await query("UPDATE sellers SET active = $2 WHERE code = $1", [sellerCode(code), active]);
}
export async function deleteSeller(code: string) {
  await query("DELETE FROM sellers WHERE code = $1", [sellerCode(code)]);
}

export type SellerStats = { orders: number; sales: number; commission: number; pending: number };
type ORow = { id: string; status: string; referral: string; subtotal: number; discount: number | null; commission: number | null; payment_ref: string | null; created_at: string | Date; paid_at: string | Date | null };

// Ventas por vendedor en el período (misma regla que los reportes: pagado o despachado, fechado por el pago,
// sin pedidos de prueba). `pending` = pedidos aún sin pagar con su código (todavía no generan comisión).
export async function sellerStats(period: Period) {
  const rows = await query<ORow>(
    `SELECT id, status, referral, subtotal, discount, commission, payment_ref, created_at, paid_at FROM orders
      WHERE referral IS NOT NULL AND COALESCE(paid_at, created_at) >= $1 AND COALESCE(paid_at, created_at) < $2 LIMIT 50000`,
    [period.from.toISOString(), period.to.toISOString()],
  );
  const out = new Map<string, SellerStats>();
  for (const r of rows) {
    const s = out.get(r.referral) ?? { orders: 0, sales: 0, commission: 0, pending: 0 };
    const o = { status: r.status, paymentRef: r.payment_ref, paidAt: r.paid_at ? new Date(r.paid_at).toISOString() : null, createdAt: new Date(r.created_at).toISOString() };
    if (isSale(o as Parameters<typeof isSale>[0])) {
      s.orders += 1;
      s.sales += Number(r.subtotal) - Number(r.discount ?? 0);
      s.commission += Number(r.commission ?? 0);
    } else if (r.status === "pendiente") s.pending += 1;
    out.set(r.referral, s);
  }
  return out;
}
