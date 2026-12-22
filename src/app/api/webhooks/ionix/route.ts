import { NextResponse } from "next/server";
import { getOrder } from "@/lib/orders";
import { tooManyRequests } from "@/lib/rate-limit";
import { getIonixOrder, verifyIonixWebhook } from "@/lib/ionix";
import { applyIonixStatus } from "@/lib/ionix-status";
import { flagPayment } from "@/lib/order-flow";

// Aviso de Ionix Payments cuando cambia el estado de una orden (type order.status: PENDING, PAID, CANCELED;
// order.refund: REFUNDED). Llega como JSON con "signature" en el cuerpo. Se reintenta hasta 5 veces si no
// respondemos 200, así que todo aquí es idempotente. Si la firma no valida (o no viene), no se confía en el aviso:
// se consulta la orden en la API de Ionix. Los datos pueden venir en la raíz o dentro de "data".

type Notice = { type?: string; status?: string; order_id?: string | number; id?: string | number; commerce_order?: string; amount?: number; currency?: { code?: string } | string; signature?: string };

const code = (c: Notice["currency"]) => (typeof c === "string" ? c : c?.code);

export async function POST(req: Request) {
  if (tooManyRequests(req, "webhook-ionix", 120, 60_000)) return NextResponse.json({ error: "Demasiadas solicitudes" }, { status: 429 });
  let body: Notice & { data?: Notice };
  try {
    body = (await req.json()) as Notice & { data?: Notice };
  } catch {
    console.warn("Aviso de Ionix con cuerpo no JSON");
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const notice: Notice = body.data && typeof body.data === "object" ? { ...body.data, type: body.type ?? body.data.type } : body;
  const ionixId = notice.order_id ?? notice.id;
  console.log(`Aviso de Ionix: type=${notice.type} status=${notice.status} orden=${ionixId} pedido=${notice.commerce_order} firma=${body.signature ? "sí" : "no"}`);
  if (!ionixId) return NextResponse.json({ ok: true, ignored: "sin orden" });

  let state = { status: notice.status, amount: notice.amount, currency: code(notice.currency) };
  let commerceOrder = notice.commerce_order;
  try {
    if (!verifyIonixWebhook(body as Record<string, unknown>)) {
      const real = await getIonixOrder(ionixId);
      if (commerceOrder && real.commerce_order && real.commerce_order !== commerceOrder) {
        return NextResponse.json({ error: "La orden no corresponde al pedido" }, { status: 409 });
      }
      commerceOrder = real.commerce_order ?? commerceOrder;
      state = { status: real.status, amount: real.amount, currency: real.currency?.code };
    }
  } catch (err) {
    console.error("No se pudo verificar el aviso de Ionix:", err);
    return NextResponse.json({ error: "No se pudo verificar el aviso" }, { status: 502 }); // Ionix reintenta
  }

  const order = commerceOrder ? await getOrder(commerceOrder) : null;
  if (!order) {
    // Un cobro real sin pedido (por ejemplo, porque se eliminó) es dinero que alguien debe revisar.
    if (String(state.status).toUpperCase() === "PAID") {
      await flagPayment("pago.sin_pedido", String(commerceOrder ?? ionixId), `Ionix ${ionixId} cobró ${state.amount ?? "?"} por el pedido ${commerceOrder ?? "sin número"}, que no existe en la tienda.`);
    }
    return NextResponse.json({ ok: true, ignored: "pedido no encontrado" });
  }
  if (notice.type && notice.type !== "order.status" && String(state.status).toUpperCase() !== "REFUNDED") {
    return NextResponse.json({ ok: true, ignored: notice.type });
  }
  const result = await applyIonixStatus(order, ionixId, state);
  console.log(`Aviso de Ionix aplicado al pedido ${order.id}: ${result}`);
  return NextResponse.json({ ok: true, status: String(state.status ?? "").toUpperCase() });
}
