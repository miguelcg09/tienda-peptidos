import "server-only";
import { randomInt } from "node:crypto";
import { query } from "./db";

// pendiente → pagado → despachado es el camino normal. fallido: el pago no se completó (puede reintentarse).
// anulado: se canceló sin pagar. reembolsado: se pagó y el dinero se devolvió. Los dos últimos son finales.
export type OrderStatus = "pendiente" | "pagado" | "despachado" | "fallido" | "anulado" | "reembolsado";
export type PaymentMethod = "tarjeta" | "transferencia";

export type OrderItem = {
  variantId: string;
  name: string; // "BPC-157 10 mg"
  qty: number;
  unitPrice: number;
};

export type OrderCustomer = {
  name: string;
  email: string;
  phone: string;
  rut: string;
  address: string;
  region: string;
  comuna: string;
  reference?: string; // depto., casa, referencia para el courier
  courier?: string; // método de envío elegido (p. ej. "Starken")
  branch?: string; // sucursal donde retira, si eligió retiro en sucursal
  lat?: number;
  lng?: number;
};

export type Order = {
  id: string;
  status: OrderStatus;
  customer: OrderCustomer;
  items: OrderItem[];
  subtotal: number;
  discount: number; // descuento del cupón (CLP)
  coupon: string | null;
  referral: string | null; // código del vendedor que refirió la venta
  commission: number; // comisión del vendedor en CLP (calculada al crear el pedido)
  shipping: number;
  total: number;
  paymentMethod: PaymentMethod;
  stockHeld: boolean; // transferencia pendiente: el stock ya se descontó y se devuelve si se anula
  paymentRef: string | null;
  createdAt: string;
  paidAt: string | null;
  tracking: string | null;
  shippedAt: string | null;
  note: string | null;
};

type OrderRow = {
  id: string;
  status: OrderStatus;
  customer: OrderCustomer | string;
  items: OrderItem[] | string;
  subtotal: number;
  discount: number | null;
  coupon: string | null;
  referral?: string | null;
  commission?: number | null;
  shipping: number;
  total: number;
  payment_method: string | null;
  stock_held: boolean | null;
  payment_ref: string | null;
  created_at: string | Date;
  paid_at: string | Date | null;
  tracking: string | null;
  shipped_at: string | Date | null;
  note: string | null;
};

const asJson = <T,>(v: T | string): T => (typeof v === "string" ? (JSON.parse(v) as T) : v);
const asIso = (v: string | Date | null) => (v == null ? null : new Date(v).toISOString());

function toOrder(r: OrderRow): Order {
  return {
    id: r.id,
    status: r.status,
    customer: asJson(r.customer),
    items: asJson(r.items),
    subtotal: Number(r.subtotal),
    discount: Number(r.discount ?? 0),
    coupon: r.coupon ?? null,
    referral: r.referral ?? null,
    commission: Number(r.commission ?? 0),
    paymentMethod: r.payment_method === "transferencia" ? "transferencia" : "tarjeta",
    stockHeld: Boolean(r.stock_held),
    shipping: Number(r.shipping),
    total: Number(r.total),
    paymentRef: r.payment_ref,
    createdAt: asIso(r.created_at)!,
    paidAt: asIso(r.paid_at),
    tracking: r.tracking ?? null,
    shippedAt: asIso(r.shipped_at ?? null),
    note: r.note ?? null,
  };
}

// Número de pedido corto y fácil de dictar: prefijo + 6 caracteres al azar de un generador seguro, sin los que se
// confunden (0/O, 1/I/L). 31^6 ≈ 890 millones de combinaciones: la consulta pública (con límite de intentos) solo
// muestra el resumen sin datos personales, y el seguimiento completo exige además el correo.
const ID_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export function newOrderId(prefix = "NPCL") {
  let rand = "";
  for (let i = 0; i < 6; i++) rand += ID_CHARS[randomInt(ID_CHARS.length)];
  return `${prefix}-${rand}`;
}

async function createOrder(
  input: Omit<Order, "status" | "paymentRef" | "createdAt" | "paidAt" | "tracking" | "shippedAt" | "note" | "stockHeld">,
) {
  const [row] = await query<OrderRow>(
    `INSERT INTO orders (id, customer, items, subtotal, discount, coupon, shipping, total, payment_method, referral, commission)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) ON CONFLICT (id) DO NOTHING RETURNING *`,
    [input.id, JSON.stringify(input.customer), JSON.stringify(input.items), input.subtotal, input.discount, input.coupon, input.shipping, input.total, input.paymentMethod, input.referral, input.commission],
  );
  return row ? toOrder(row) : null;
}

// Crea el pedido con un número nuevo; si por azar el número ya existe, prueba con otro.
export async function createOrderUnique(prefix: string, input: Omit<Parameters<typeof createOrder>[0], "id">) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const order = await createOrder({ ...input, id: newOrderId(prefix) });
    if (order) return order;
  }
  throw new Error("No se pudo generar un número de pedido libre");
}

export async function setStockHeld(id: string, held: boolean) {
  await query(`UPDATE orders SET stock_held = $2 WHERE id = $1`, [id, held]);
}

export async function getOrder(id: string) {
  const [row] = await query<OrderRow>(`SELECT * FROM orders WHERE id = $1`, [id]);
  return row ? toOrder(row) : null;
}

// Lee el pedido y lo bloquea hasta el final de la transacción (usar solo dentro de transaction()).
export async function lockOrder(id: string) {
  const [row] = await query<OrderRow>(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [id]);
  return row ? toOrder(row) : null;
}

export async function setOrderStatus(id: string, status: OrderStatus, stockHeld: boolean) {
  await query(`UPDATE orders SET status = $2, stock_held = $3 WHERE id = $1`, [id, status, stockHeld]);
}

export async function appendOrderNote(id: string, text: string) {
  await query(`UPDATE orders SET note = CASE WHEN COALESCE(note, '') = '' THEN $2 ELSE note || ' · ' || $2 END WHERE id = $1`, [id, text]);
}

// Marca el pedido como pagado una sola vez; devuelve null si ya estaba pagado o despachado (evita correos
// y descuentos de stock duplicados, y que un aviso repetido de la pasarela o una pestaña vieja del panel
// devuelvan un pedido despachado al estado «pagado»).
export async function markPaid(id: string, paymentRef: string | null) {
  const [row] = await query<OrderRow>(
    `UPDATE orders SET status = 'pagado', payment_ref = $2, paid_at = now()
     WHERE id = $1 AND status IN ('pendiente', 'fallido') RETURNING *`,
    [id, paymentRef],
  );
  return row ? toOrder(row) : null;
}

// Guarda la referencia de la pasarela apenas se crea el cobro (por ejemplo "ionix-12345"), para poder consultar
// su estado aunque el aviso de la pasarela no llegue. Solo en pedidos aún pendientes.
export async function setPaymentRef(id: string, paymentRef: string) {
  await query(`UPDATE orders SET payment_ref = $2 WHERE id = $1 AND status = 'pendiente'`, [id, paymentRef]);
}

export async function markFailed(id: string, paymentRef: string | null) {
  const [row] = await query<OrderRow>(
    `UPDATE orders SET status = 'fallido', payment_ref = COALESCE($2, payment_ref) WHERE id = $1 AND status = 'pendiente' RETURNING *`,
    [id, paymentRef],
  );
  return row ? toOrder(row) : null;
}

// Marca como despachado con número de seguimiento; devuelve null si no estaba pagado.
export async function markShipped(id: string, tracking: string) {
  const [row] = await query<OrderRow>(
    `UPDATE orders SET status = 'despachado', tracking = $2, shipped_at = now()
     WHERE id = $1 AND status = 'pagado' RETURNING *`,
    [id, tracking],
  );
  return row ? toOrder(row) : null;
}

export async function setOrderNote(id: string, note: string) {
  await query(`UPDATE orders SET note = $2 WHERE id = $1`, [id, note || null]);
}

// Cualquier pedido se puede eliminar desde el panel (queda en la auditoría). Los pagados o despachados piden una
// confirmación más fuerte porque desaparecen de ventas y reportes y no devuelven stock.
export function orderIsSale(o: Pick<Order, "paymentRef" | "status">) {
  return o.paymentRef !== "modo-prueba" && (o.status === "pagado" || o.status === "despachado");
}

export async function deleteOrder(id: string) {
  await query(`DELETE FROM orders WHERE id = $1`, [id]);
}

export async function listOrders(limit = 100, status?: string) {
  const rows = status
    ? await query<OrderRow>(`SELECT * FROM orders WHERE status = $2 ORDER BY created_at DESC LIMIT $1`, [limit, status])
    : await query<OrderRow>(`SELECT * FROM orders ORDER BY created_at DESC LIMIT $1`, [limit]);
  return rows.map(toOrder);
}
