import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { query, transaction } from "./db";
import { appendOrderNote, deleteOrder, lockOrder, markFailed, markPaid, setOrderStatus, type Order } from "./orders";
import { reclaimCoupon, releaseCoupon } from "./coupons";
import { restoreForOrder, sellForOrder, SYSTEM, type Who } from "./inventory";
import { logAudit } from "./audit";
import { sendOrderEmails } from "./email";
import { getSettings } from "./settings";

// Cambios de estado de un pedido que mueven stock, cupones o dinero. Cada uno es una sola transacción con el pedido
// bloqueado: repetir un aviso de la pasarela o apretar dos veces un botón no descuenta ni devuelve dos veces.

// Pago confirmado (pasarela o transferencia). Devuelve null si el pedido ya no estaba pendiente ni fallido.
export async function settlePaid(id: string, ref: string | null, who: Who = SYSTEM): Promise<Order | null> {
  const done = await transaction(async () => {
    const before = await lockOrder(id);
    const paid = before && (await markPaid(id, ref));
    if (!paid) return null;
    // El cupón se devolvió al fallar el pago: si al final se pagó, ese uso vuelve a contar.
    if (before.status === "fallido" && paid.coupon) await reclaimCoupon(paid.coupon);
    // Las transferencias ya descontaron su stock al reservar.
    const missing = paid.stockHeld ? [] : await sellForOrder(paid.items, id, who);
    const shortText = missing.map((m) => `${m.qty} × ${paid.items.find((i) => i.variantId === m.variantId)?.name ?? m.variantId}`).join(", ");
    if (shortText) await appendOrderNote(id, `Pagado sin stock suficiente: faltan ${shortText}.`);
    return { paid, shortText };
  });
  if (!done) return null;
  if (done.shortText) await logAudit(who, "pago.sin_stock", { entity: "pedido", entityId: id, summary: `El pedido ${id} se pagó, pero faltan ${done.shortText}. Repón o devuelve el dinero.` });
  await sendOrderEmails(done.paid, await getSettings());
  return done.paid;
}

// El pago no se completó: el pedido queda «fallido» y se devuelve el uso del cupón (una sola vez).
export async function failPayment(id: string, ref: string | null) {
  return transaction(async () => {
    const failed = await markFailed(id, ref);
    if (failed?.coupon) await releaseCoupon(failed.coupon);
    return failed;
  });
}

// Anula un pedido que no se pagó. El pedido se conserva; vuelve el stock reservado y el uso del cupón.
export async function cancelOrder(id: string, who: Who): Promise<{ order: Order; released: boolean } | null> {
  return transaction(async () => {
    const o = await lockOrder(id);
    if (!o || (o.status !== "pendiente" && o.status !== "fallido")) return null;
    const released = await undoPending(o, who, "Pedido anulado");
    await setOrderStatus(id, "anulado", false);
    return { order: o, released };
  });
}

async function undoPending(o: Order, who: Who, reason: string) {
  if (o.status !== "pendiente") return false; // un pago fallido ya devolvió su cupón y nunca reservó stock
  if (o.coupon) await releaseCoupon(o.coupon);
  if (o.stockHeld) await restoreForOrder(o.items, o.id, { kind: "liberacion", who, reason });
  return o.stockHeld;
}

// Registra que el dinero de un pedido pagado se devolvió (la devolución misma se hace en Ionix o en el banco).
export async function refundOrder(id: string, who: Who, returnStock: boolean): Promise<Order | null> {
  return transaction(async () => {
    const o = await lockOrder(id);
    if (!o || (o.status !== "pagado" && o.status !== "despachado")) return null;
    if (returnStock) await restoreForOrder(o.items, id, { kind: "devolucion", who, reason: "Pedido reembolsado" });
    await setOrderStatus(id, "reembolsado", false);
    return o;
  });
}

// Elimina el pedido por completo. Si estaba pendiente, antes devuelve lo que tenía tomado.
export async function eraseOrder(id: string, who: Who): Promise<{ order: Order; released: boolean } | null> {
  return transaction(async () => {
    const o = await lockOrder(id);
    if (!o) return null;
    const released = await undoPending(o, who, "Pedido eliminado");
    await deleteOrder(id);
    return { order: o, released };
  });
}

// Avisos de la pasarela que alguien del equipo debe mirar (pago sin pedido, monto distinto, reembolso…). Quedan en
// Auditoría una sola vez aunque el aviso se repita.
export async function flagPayment(action: string, id: string, summary: string) {
  console.error(`${action}: ${summary}`);
  try {
    const seen = await query("SELECT 1 AS x FROM audit_log WHERE action = $1 AND entity_id = $2 AND summary = $3 LIMIT 1", [action, id.slice(0, 80), summary]);
    if (seen.length > 0) return;
  } catch (err) {
    console.error(err);
  }
  await logAudit(SYSTEM, action, { entity: "pedido", entityId: id, summary });
}

// Permiso para ver el resumen del pedido recién hecho en el mismo navegador, sin pedir el correo: una cookie que
// JavaScript no puede leer, con una huella de datos que solo conocen la tienda y quien compró.
export const ORDER_COOKIE = "pedido";
export const ORDER_COOKIE_AGE = 2 * 86400;
const fingerprint = (o: Order) => createHash("sha256").update([o.id, o.customer.email.toLowerCase(), o.customer.rut, o.customer.phone, o.createdAt].join("|")).digest("base64url");
export const orderCookie = (o: Order) => `${o.id}.${fingerprint(o)}`;
export function cookieMatches(o: Order, cookie: string | undefined) {
  if (!cookie) return false;
  const a = Buffer.from(cookie);
  const b = Buffer.from(orderCookie(o));
  return a.length === b.length && timingSafeEqual(a, b);
}
