import "server-only";
import { hasFase2, query, transaction } from "./db";

// Inventario propio de la tienda. El stock vive en variants.stock (NULL = sin control) y solo cambia aquí: cada cambio
// se hace con la fila bloqueada y deja un movimiento en stock_movements dentro de la misma transacción. Los
// movimientos solo se agregan; no hay forma de editarlos ni borrarlos desde el panel.

export type MovementKind = "inicial" | "entrada" | "salida" | "conteo" | "control" | "reserva" | "venta" | "liberacion" | "devolucion";
export const movementLabel: Record<MovementKind, string> = {
  inicial: "Stock inicial",
  entrada: "Entrada",
  salida: "Salida",
  conteo: "Corrección por conteo",
  control: "Cambio de control de stock",
  reserva: "Reserva (transferencia)",
  venta: "Venta",
  liberacion: "Reserva liberada",
  devolucion: "Devolución al stock",
};

export type Who = { id: number | null; name: string };
export const SYSTEM: Who = { id: null, name: "Sistema" };

type Line = { variantId: string; qty: number };
type Meta = { kind: MovementKind; who: Who; reason?: string; orderId?: string };
type VariantRow = { id: string; product_slug: string; label: string; name: string; stock: number | null };

async function lockVariant(id: string) {
  const [v] = await query<VariantRow>(
    `SELECT v.id, v.product_slug, v.label, p.name, v.stock FROM variants v JOIN products p ON p.slug = v.product_slug WHERE v.id = $1 FOR UPDATE OF v`,
    [id],
  );
  return v ?? null;
}

async function record(v: VariantRow, delta: number, after: number | null, m: Meta) {
  if (!(await hasFase2())) return;
  await query(
    `INSERT INTO stock_movements (variant_id, product_slug, label, kind, delta, stock_after, reason, order_id, actor_id, actor_name)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [v.id, v.product_slug, `${v.name} ${v.label}`, m.kind, delta, after, m.reason ?? "", m.orderId ?? null, m.who.id, m.who.name],
  );
}

async function setStock(v: VariantRow, after: number | null) {
  await query("UPDATE variants SET stock = $2 WHERE id = $1", [v.id, after]);
}

// Siempre en el mismo orden: dos pedidos con los mismos productos no se bloquean entre sí.
const sorted = (items: Line[]) => [...items].sort((a, b) => (a.variantId < b.variantId ? -1 : 1));

export class OutOfStock extends Error {
  constructor(readonly variantId: string) {
    super(`Sin stock suficiente: ${variantId}`);
  }
}

// Reserva para una transferencia: descuenta solo si alcanza para todo el pedido; si no, lanza OutOfStock y la
// transacción completa se deshace.
export async function reserveForOrder(items: Line[], orderId: string) {
  await transaction(async () => {
    for (const it of sorted(items)) {
      const v = await lockVariant(it.variantId);
      if (!v) throw new OutOfStock(it.variantId);
      if (v.stock == null) continue;
      if (v.stock < it.qty) throw new OutOfStock(it.variantId);
      await setStock(v, v.stock - it.qty);
      await record(v, -it.qty, v.stock - it.qty, { kind: "reserva", who: SYSTEM, orderId });
    }
  });
}

// Venta ya pagada: el dinero entró, así que se descuenta lo que haya (nunca bajo cero) y se devuelve lo que faltó para
// que el equipo lo resuelva con el cliente.
export async function sellForOrder(items: Line[], orderId: string, who: Who): Promise<Line[]> {
  return transaction(async () => {
    const missing: Line[] = [];
    for (const it of sorted(items)) {
      const v = await lockVariant(it.variantId);
      if (!v || v.stock == null) continue;
      const taken = Math.min(v.stock, it.qty);
      const short = it.qty - taken;
      if (short > 0) missing.push({ variantId: it.variantId, qty: short });
      await setStock(v, v.stock - taken);
      await record(v, -taken, v.stock - taken, { kind: "venta", who, orderId, reason: short > 0 ? `Faltaron ${short} ${short === 1 ? "unidad" : "unidades"}` : "" });
    }
    return missing;
  });
}

// Devuelve al stock lo que este pedido descontó de verdad según sus movimientos (si se vendió con faltante, no se
// inventan unidades, y repetirlo no devuelve dos veces). Los pedidos anteriores al historial devuelven lo pedido.
export async function restoreForOrder(items: Line[], orderId: string, m: { kind: "liberacion" | "devolucion"; who: Who; reason?: string }) {
  await transaction(async () => {
    const rows = (await hasFase2())
      ? await query<{ variant_id: string; net: number | string }>("SELECT variant_id, sum(delta)::int AS net FROM stock_movements WHERE order_id = $1 GROUP BY variant_id", [orderId])
      : [];
    const net = new Map(rows.map((r) => [r.variant_id, Number(r.net)]));
    for (const it of sorted(items)) {
      const qty = rows.length > 0 ? Math.max(0, -(net.get(it.variantId) ?? 0)) : it.qty;
      if (qty === 0) continue;
      const v = await lockVariant(it.variantId);
      if (!v || v.stock == null) continue;
      await setStock(v, v.stock + qty);
      await record(v, qty, v.stock + qty, { ...m, orderId });
    }
  });
}

export type AdjustOp = "entrada" | "salida" | "conteo" | "sin-control";
export type AdjustResult = { ok: true; label: string; slug: string; before: number | null; after: number | null } | { ok: false; error: "no-existe" | "insuficiente" | "sin-stock" | "igual" };

// Ajuste manual del panel. Entrada y salida suman o restan sobre el stock del momento; el conteo lo fija.
export async function adjustStock(variantId: string, op: AdjustOp, qty: number, reason: string, who: Who): Promise<AdjustResult> {
  return transaction(async () => {
    const v = await lockVariant(variantId);
    if (!v) return { ok: false, error: "no-existe" };
    if (v.stock == null && (op === "entrada" || op === "salida")) return { ok: false, error: "sin-stock" };
    const cur = v.stock ?? 0;
    const after = op === "entrada" ? cur + qty : op === "salida" ? cur - qty : op === "conteo" ? qty : null;
    if (after != null && after < 0) return { ok: false, error: "insuficiente" };
    if (after === v.stock) return { ok: false, error: "igual" };
    await setStock(v, after);
    const kind: MovementKind = op === "sin-control" || v.stock == null ? "control" : op;
    await record(v, (after ?? 0) - cur, after, { kind, who, reason });
    return { ok: true, label: `${v.name} ${v.label}`, slug: v.product_slug, before: v.stock, after };
  });
}

// Deja constancia del stock con que nace una presentación nueva.
export async function recordInitial(variantIds: string[], who: Who) {
  await transaction(async () => {
    for (const id of variantIds) {
      const v = await lockVariant(id);
      if (v?.stock != null) await record(v, v.stock, v.stock, { kind: "inicial", who });
    }
  });
}

// ---- Lectura para el panel

// Los pedidos guardan sus productos en JSONB; según el controlador quedaron como lista o como texto con la lista.
const ITEMS = `jsonb_array_elements(CASE jsonb_typeof(o.items) WHEN 'string' THEN (o.items #>> '{}')::jsonb ELSE o.items END) AS i`;

export type InventoryRow = { variantId: string; slug: string; name: string; label: string; visible: boolean; stock: number | null; reserved: number; sold: number };

export async function listInventory(): Promise<InventoryRow[]> {
  const rows = await query<{ id: string; product_slug: string; name: string; label: string; visible: boolean; stock: number | null; reserved: number | string | null; sold: number | string | null }>(
    `SELECT v.id, v.product_slug, p.name, v.label, p.visible, v.stock, u.reserved, u.sold
       FROM variants v JOIN products p ON p.slug = v.product_slug
       LEFT JOIN (
         SELECT i->>'variantId' AS variant_id,
                sum(CASE WHEN o.status = 'pendiente' AND o.stock_held THEN (i->>'qty')::int ELSE 0 END)::int AS reserved,
                sum(CASE WHEN o.status IN ('pagado', 'despachado') AND COALESCE(o.payment_ref, '') <> 'modo-prueba' THEN (i->>'qty')::int ELSE 0 END)::int AS sold
           FROM orders o, ${ITEMS} GROUP BY 1
       ) u ON u.variant_id = v.id
      ORDER BY p.visible DESC, p.sort, p.name, v.sort`,
  );
  return rows.map((r) => ({
    variantId: r.id, slug: r.product_slug, name: r.name, label: r.label, visible: Boolean(r.visible),
    stock: r.stock == null ? null : Number(r.stock), reserved: Number(r.reserved ?? 0), sold: Number(r.sold ?? 0),
  }));
}

export type Movement = { id: number; at: string; variantId: string; label: string; kind: MovementKind; delta: number; stockAfter: number | null; reason: string; orderId: string | null; actorName: string };

export async function listMovements(f: { variantId?: string; limit: number; offset?: number }): Promise<{ total: number; rows: Movement[] }> {
  if (!(await hasFase2())) return { total: 0, rows: [] };
  const where = f.variantId ? "WHERE variant_id = $1" : "";
  const params = f.variantId ? [f.variantId] : [];
  const [c] = await query<{ n: number | string }>(`SELECT count(*)::int AS n FROM stock_movements ${where}`, params);
  const rows = await query<{ id: number; at: string | Date; variant_id: string; label: string; kind: string; delta: number; stock_after: number | null; reason: string; order_id: string | null; actor_name: string }>(
    `SELECT * FROM stock_movements ${where} ORDER BY id DESC LIMIT ${Math.max(1, Math.floor(f.limit))} OFFSET ${Math.max(0, Math.floor(f.offset ?? 0))}`,
    params,
  );
  return {
    total: Number(c?.n ?? 0),
    rows: rows.map((r) => ({
      id: Number(r.id), at: new Date(r.at).toISOString(), variantId: r.variant_id, label: r.label, kind: r.kind as MovementKind, delta: Number(r.delta),
      stockAfter: r.stock_after == null ? null : Number(r.stock_after), reason: r.reason, orderId: r.order_id, actorName: r.actor_name,
    })),
  };
}
