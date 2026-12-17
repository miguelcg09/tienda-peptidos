import { NextResponse } from "next/server";
import { getOrder, markFailed, markPaid } from "@/lib/orders";
import { sendOrderEmails } from "@/lib/email";
import { getSettings } from "@/lib/settings";
import { decrementStock } from "@/lib/catalog";
import { tooManyRequests } from "@/lib/rate-limit";
import { getIonixOrder, verifyIonixWebhook } from "@/lib/ionix";

// Aviso de Ionix Payments cuando cambia el estado de una orden (type order.status: PENDING, PAID, CANCELED;
// order.refund: REFUNDED). Llega como JSON con "signature" en el cuerpo. Se reintenta hasta 5 veces si no
// respondemos 200, así que todo aquí es idempotente (markPaid solo actúa sobre pedidos pendientes o fallidos).
// Si la firma no valida (o no viene), no se confía en el aviso: se consulta la orden en la API de Ionix.

type Notice = { type?: string; status?: string; order_id?: string | number; commerce_order?: string; amount?: number; currency?: { code?: string }; signature?: string };

export async function POST(req: Request) {
  if (tooManyRequests(req, "webhook-ionix", 120, 60_000)) return NextResponse.json({ error: "Demasiadas solicitudes" }, { status: 429 });
  let notice: Notice;
  try {
    notice = (await req.json()) as Notice;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  if (!notice.order_id || !notice.commerce_order) return NextResponse.json({ ok: true, ignored: "sin pedido" });

  let status = String(notice.status ?? "").toUpperCase();
  let amount = notice.amount;
  let currency = notice.currency?.code;
  try {
    if (!verifyIonixWebhook(notice as Record<string, unknown>)) {
      const real = await getIonixOrder(notice.order_id);
      if (real.commerce_order && real.commerce_order !== notice.commerce_order) {
        return NextResponse.json({ error: "La orden no corresponde al pedido" }, { status: 409 });
      }
      status = String(real.status ?? "").toUpperCase();
      amount = real.amount;
      currency = real.currency?.code;
    }
  } catch (err) {
    console.error("No se pudo verificar el aviso de Ionix:", err);
    return NextResponse.json({ error: "No se pudo verificar el aviso" }, { status: 502 }); // Ionix reintenta
  }

  const order = await getOrder(notice.commerce_order);
  if (!order) return NextResponse.json({ ok: true, ignored: "pedido no encontrado" });
  const ref = `ionix-${notice.order_id}`;

  if (notice.type === "order.status" && status === "PAID") {
    const amountOk = amount != null && Math.round(Number(amount)) === order.total;
    const currencyOk = !currency || currency.toUpperCase() === "CLP";
    if (!amountOk || !currencyOk) {
      console.error(`Ionix ${notice.order_id} no coincide con el pedido ${order.id}: ${amount} ${currency} vs ${order.total} CLP`);
      return NextResponse.json({ ok: true, ignored: "monto o moneda distintos" });
    }
    const paid = await markPaid(order.id, ref);
    if (paid) {
      await decrementStock(paid.items);
      await sendOrderEmails(paid, await getSettings());
    }
  } else if (notice.type === "order.status" && status === "CANCELED") {
    await markFailed(order.id, ref); // solo afecta pedidos aún pendientes; el cliente puede volver a intentar
  } else if (status === "REFUNDED") {
    console.warn(`Ionix avisó reembolso de la orden ${notice.order_id} (pedido ${order.id}); revísalo en el panel.`);
  }
  return NextResponse.json({ ok: true, status });
}
