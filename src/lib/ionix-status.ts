import "server-only";
import { getOrder, type Order } from "@/lib/orders";
import { failPayment, flagPayment, settlePaid } from "@/lib/order-flow";
import { getIonixOrder } from "@/lib/ionix";

// Aplica a un pedido el estado de su orden en Ionix. Lo usan el webhook y la consulta de respaldo de la página de
// éxito. Es idempotente: settlePaid solo actúa sobre pedidos pendientes o fallidos y failPayment solo sobre pendientes. Lo que
// no calza (monto distinto, pago de un pedido anulado, reembolso) no cambia el pedido: queda en Auditoría para revisarlo.
export async function applyIonixStatus(order: Order, ionixId: string | number, state: { status?: string; amount?: number; currency?: string }) {
  const status = String(state.status ?? "").toUpperCase();
  const ref = `ionix-${ionixId}`;
  if (status === "PAID") {
    const amountOk = state.amount != null && Math.round(Number(state.amount)) === order.total;
    const currencyOk = !state.currency || state.currency.toUpperCase() === "CLP";
    if (!amountOk || !currencyOk) {
      await flagPayment("pago.monto_distinto", order.id, `Ionix ${ionixId} informa ${state.amount} ${state.currency ?? "CLP"} y el pedido ${order.id} es de ${order.total} CLP: no se marcó como pagado.`);
      return "monto o moneda distintos";
    }
    if (await settlePaid(order.id, ref)) return "pagado";
    const now = await getOrder(order.id);
    if (now && (now.status === "anulado" || now.status === "reembolsado")) {
      await flagPayment("pago.pedido_cerrado", order.id, `Ionix ${ionixId} cobró el pedido ${order.id}, que está ${now.status}: revisa si corresponde devolver el dinero.`);
      return `pago de un pedido ${now.status}`;
    }
    if (now?.paymentRef && now.paymentRef !== ref) {
      await flagPayment("pago.duplicado", order.id, `El pedido ${order.id} ya estaba pagado (${now.paymentRef}) y llegó otro pago (${ref}): puede ser un cobro doble.`);
    }
    return "ya estaba pagado";
  }
  if (status === "CANCELED") {
    await failPayment(order.id, ref); // el cliente puede volver a intentar
    return "anulado";
  }
  if (status === "REFUNDED") {
    await flagPayment("pago.reembolso", order.id, `Ionix avisó un reembolso de la orden ${ionixId} (pedido ${order.id}). Si es por el total, márcalo como reembolsado en Pedidos.`);
    return "reembolso avisado";
  }
  return status.toLowerCase() || "sin estado";
}

// Respaldo por si el aviso de Ionix no llega o se atrasa: la página de éxito consulta el pedido cada 3 s y, si sigue
// pendiente y fue un cobro de Ionix, se pregunta a Ionix (como mucho una vez cada 6 s por pedido).
const lastCheck = new Map<string, number>();
export async function refreshFromIonix(order: Order, maxAgeHours = 24): Promise<Order> {
  if (order.status !== "pendiente" || !order.paymentRef?.startsWith("ionix-")) return order;
  if (Date.now() - new Date(order.createdAt).getTime() > maxAgeHours * 3600_000) return order;
  const now = Date.now();
  if (now - (lastCheck.get(order.id) ?? 0) < 6000) return order;
  lastCheck.set(order.id, now);
  if (lastCheck.size > 500) lastCheck.clear();
  const ionixId = order.paymentRef.slice("ionix-".length);
  try {
    const real = await getIonixOrder(ionixId);
    if (real.commerce_order && real.commerce_order !== order.id) return order;
    await applyIonixStatus(order, ionixId, { status: real.status, amount: real.amount, currency: real.currency?.code });
    return (await getOrder(order.id)) ?? order;
  } catch (err) {
    console.error(`No se pudo consultar Ionix para el pedido ${order.id}:`, err);
    return order;
  }
}

// El panel de pedidos revisa con Ionix los cobros con tarjeta que siguen pendientes (hasta 3 días), por si el cliente
// cerró la pestaña y el aviso de Ionix no llegó. Devuelve cuántos cambiaron de estado. Máximo 10 por carga y 8 s.
export async function refreshPendingIonix(orders: Order[]): Promise<number> {
  const pending = orders.filter((o) => o.status === "pendiente" && o.paymentRef?.startsWith("ionix-")).slice(0, 10);
  if (pending.length === 0) return 0;
  const work = Promise.all(pending.map((o) => refreshFromIonix(o, 72).then((r) => (r.status !== o.status ? 1 : 0))));
  const limit = new Promise<number[]>((resolve) => setTimeout(() => resolve([]), 8000));
  const changed = await Promise.race([work, limit]);
  return changed.reduce((a, b) => a + b, 0);
}
