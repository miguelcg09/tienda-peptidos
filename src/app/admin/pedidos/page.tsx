import Link from "next/link";
import { listOrders, orderIsSale } from "@/lib/orders";
import { SelectAll } from "./SelectAll";
import { formatCLP } from "@/lib/products";
import { cancelOrderAction, confirmTransfer, refundOrderAction, remindTransfer, removeOrder, removeOrders, saveOrderNote, shipOrder } from "../actions";
import { ConfirmButton } from "../ConfirmButton";
import { requirePage } from "@/lib/admin";
import { refreshPendingIonix } from "@/lib/ionix-status";

export const dynamic = "force-dynamic";

// Color y emoji por estado (solo en el panel interno).
const tone: Record<string, string> = {
  pagado: "bg-blue-600 text-white",
  despachado: "bg-green-700 text-white",
  pendiente: "bg-amber-100 text-amber-900",
  fallido: "bg-red-100 text-red-800 ring-1 ring-red-300",
  anulado: "bg-gray-200 text-gray-800",
  reembolsado: "bg-violet-100 text-violet-900",
};
const emoji: Record<string, string> = { pagado: "💳", despachado: "🚚", pendiente: "⏳", fallido: "❌", anulado: "🚫", reembolsado: "↩️" };

// Enlace de WhatsApp al teléfono del cliente (números chilenos de 9 dígitos sin código de país → +56).
function customerWa(phone: string, text: string) {
  let d = phone.replace(/\D/g, "");
  if (d.length === 9) d = `56${d}`;
  if (d.length === 8) d = `569${d}`;
  return d.length >= 10 ? `https://wa.me/${d}?text=${encodeURIComponent(text)}` : null;
}

export default async function Pedidos({ searchParams }: { searchParams: Promise<{ recordatorio?: string; orden?: string; eliminados?: string; estado?: string }> }) {
  await requirePage();
  const { recordatorio, orden, eliminados, estado } = await searchParams;
  const filter = estado && Object.hasOwn(tone, estado) ? estado : undefined;
  let orders = await listOrders(200, filter);
  // Cobros con tarjeta que quedaron pendientes: se pregunta a Ionix antes de mostrar la lista.
  if (await refreshPendingIonix(orders)) orders = await listOrders(200, filter);
  const fmtDate = (iso: string) => new Date(iso).toLocaleString("es-CL", { timeZone: "America/Santiago" });

  return (
    <div>
      <h1 className="font-display text-3xl font-bold">Pedidos</h1>
      <p className="mt-1 text-sm text-muted">{orders.length} {orders.length === 1 ? "pedido" : "pedidos"}{filter && ` en estado ${filter}`}, del más reciente al más antiguo.</p>
      <nav aria-label="Filtrar por estado" className="mt-4 flex flex-wrap gap-2">
        {[undefined, ...Object.keys(tone)].map((s) => (
          <Link key={s ?? "todos"} href={s ? `/admin/pedidos?estado=${s}` : "/admin/pedidos"} aria-current={s === filter ? "true" : undefined} className={`inline-flex min-h-10 items-center rounded-btn border px-3 text-sm capitalize ${s === filter ? "border-accent bg-accent text-on-accent" : "hover:border-accent"}`}>
            {s ?? "Todos"}
          </Link>
        ))}
      </nav>
      {recordatorio === "ok" && <p role="status" className="mt-4 rounded-btn bg-accent/10 p-3 text-sm text-accent">Recordatorio enviado por correo{orden ? ` (pedido ${orden})` : ""}.</p>}
      {recordatorio === "error" && <p role="status" className="mt-4 rounded-btn bg-red-500/10 p-3 text-sm text-red-800 dark:text-red-200">No se pudo enviar el correo. Revisa que RESEND_API_KEY esté en Vercel, o escríbele por WhatsApp.</p>}
      {eliminados && <p role="status" className="mt-4 rounded-btn bg-accent/10 p-3 text-sm text-accent">{eliminados === "1" ? "Se eliminó 1 pedido." : `Se eliminaron ${Number(eliminados) || 0} pedidos.`}</p>}
      {orders.length > 0 && (
        <form id="borrar-varios" action={removeOrders} className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card border bg-surface px-5 py-3">
          <SelectAll />
          <span className="grow text-xs text-muted">Marca los pedidos a eliminar con la casilla de la izquierda.</span>
          <ConfirmButton message="¿Eliminar los pedidos marcados? No se puede deshacer. Los pagados o despachados desaparecen de Ventas y Reportes y NO devuelven stock; las transferencias pendientes sí devuelven su stock reservado." className="inline-flex min-h-10 items-center rounded-btn border border-red-300 px-3 text-sm font-semibold text-red-700 hover:bg-red-50">
            Eliminar marcados
          </ConfirmButton>
        </form>
      )}
      {orders.length === 0 ? (
        <p className="mt-10 text-muted">{filter ? "No hay pedidos en ese estado." : "Todavía no hay pedidos."}</p>
      ) : (
        <div className="mt-8 space-y-3">
          {orders.map((o) => {
            const deletable = true;
            const sale = orderIsSale(o);
            return (
              <div key={o.id} className="flex items-start gap-3">
              <span className="flex h-[3.25rem] w-5 shrink-0 items-center justify-center">
                {deletable && <input type="checkbox" name="ids" value={o.id} form="borrar-varios" aria-label={`Marcar pedido ${o.id}`} className="h-4 w-4" />}
              </span>
              <details className="min-w-0 grow rounded-card border bg-surface">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4 text-sm">
                  <span className="font-mono font-semibold">{o.id}</span>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone[o.status]}`}><span aria-hidden="true">{emoji[o.status]}</span>{o.status}</span>
                  {o.paymentMethod === "transferencia" && <span className="text-xs text-muted">transferencia</span>}
                  <span className="text-muted">{fmtDate(o.createdAt)}</span>
                  <span className="grow">{o.customer.name}</span>
                  <span className="font-semibold">{formatCLP(o.total)}</span>
                </summary>
                <div className="grid gap-6 border-t-2 px-5 py-4 text-sm md:grid-cols-2">
                  <div>
                    <p className="font-semibold">Cliente</p>
                    <p className="mt-1 text-muted">
                      {o.customer.name} · RUT {o.customer.rut}<br />
                      {o.customer.email} · {o.customer.phone}<br />
                      {o.customer.address}, {o.customer.comuna}, {o.customer.region}
                      {o.customer.reference && <><br />Referencia: {o.customer.reference}</>}
                      {o.customer.courier && <><br /><strong className="text-fg">Envío: {o.customer.courier}</strong>{o.customer.branch && ` · retira en ${o.customer.branch}`}</>}
                    </p>
                    {o.customer.lat != null && o.customer.lng != null && (
                      <a
                        href={`https://www.google.com/maps?q=${o.customer.lat},${o.customer.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-block text-xs text-accent hover:underline"
                      >
                        📍 Ver punto de entrega en el mapa
                      </a>
                    )}
                    {o.paymentRef && <p className="mt-2 text-xs text-muted">Ref. pago: {o.paymentRef}</p>}
                    {o.status === "despachado" && (
                      <p className="mt-2 text-xs text-muted">
                        Despachado {o.shippedAt && fmtDate(o.shippedAt)} · Seguimiento: <strong className="text-fg">{o.tracking}</strong>
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="font-semibold">Productos</p>
                    <ul className="mt-1 space-y-1 text-muted">
                      {o.items.map((i) => (
                        <li key={i.variantId} className="flex justify-between">
                          <span>{i.name} × {i.qty}</span><span>{formatCLP(i.unitPrice * i.qty)}</span>
                        </li>
                      ))}
                      {o.discount > 0 && <li className="flex justify-between"><span>Descuento{o.coupon && ` (${o.coupon})`}</span><span>-{formatCLP(o.discount)}</span></li>}
                      <li className="flex justify-between"><span>Envío</span><span>{o.shipping ? formatCLP(o.shipping) : "Gratis"}</span></li>
                      <li className="flex justify-between font-semibold text-fg"><span>Total</span><span>{formatCLP(o.total)}</span></li>
                    </ul>
                    {o.referral && <p className="mt-2 text-xs text-muted" data-testid="pedido-vendedor">Vendedor: <strong className="font-mono text-fg">{o.referral}</strong> · comisión {formatCLP(o.commission)}</p>}
                  </div>

                  {o.status === "pendiente" && o.paymentMethod === "transferencia" && (
                    <form action={confirmTransfer} className="flex flex-wrap items-center gap-3 rounded-card border border-amber-400/40 bg-amber-400/10 p-3 md:col-span-2">
                      <input type="hidden" name="id" value={o.id} />
                      <p className="grow text-xs text-amber-900 dark:text-amber-100">
                        Pendiente de transferencia, con el stock reservado. Cuando veas el abono de <strong>{formatCLP(o.total)}</strong> en tu cuenta, confírmalo aquí y el cliente recibe la confirmación. Si no paga, anula el pedido y el stock vuelve.
                      </p>
                      <button className="btn-primary text-sm">Confirmar pago recibido</button>
                    </form>
                  )}
                  {o.status === "pendiente" && o.paymentMethod === "transferencia" && (() => {
                    const wa = customerWa(o.customer.phone, `Hola ${o.customer.name.split(" ")[0]}, te escribimos de la tienda por tu pedido ${o.id} de ${formatCLP(o.total)}. Aún no vemos la transferencia: ¿pudiste hacerla? Si ya la hiciste, mándanos el comprobante por aquí. ¡Gracias!`);
                    return (
                      <div className="flex flex-wrap items-center gap-2 md:col-span-2" data-testid="recordar">
                        <p className="grow text-xs text-muted">¿No ha transferido? Recuérdaselo:</p>
                        <form action={remindTransfer.bind(null, o.id)}>
                          <button className="inline-flex min-h-10 items-center rounded-btn border px-3 text-sm hover:border-accent">Enviar recordatorio por correo</button>
                        </form>
                        {wa && <a href={wa} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center rounded-btn bg-[#25D366] px-3 text-sm font-semibold text-[#06301a]">Escribirle por WhatsApp</a>}
                      </div>
                    );
                  })()}

                  {o.status === "pagado" && (
                    <form action={shipOrder} className="flex flex-wrap items-end gap-2 rounded-card border p-3 md:col-span-2">
                      <input type="hidden" name="id" value={o.id} />
                      <label className="grow text-xs text-muted">
                        Número de seguimiento (Chilexpress, Starken, Blue…)
                        <input name="tracking" required placeholder="Ej: 123456789" className="field" />
                      </label>
                      <button className="btn-primary text-sm">Marcar despachado y avisar al cliente</button>
                    </form>
                  )}

                  {sale && (
                    <form action={refundOrderAction} className="flex flex-wrap items-center gap-3 md:col-span-2">
                      <input type="hidden" name="id" value={o.id} />
                      <p className="grow text-xs text-muted">¿Devolviste el dinero? Primero haz la devolución en Ionix o en tu banco y después regístrala aquí.</p>
                      <label className="inline-flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" name="devolverStock" className="h-4 w-4" /> Las unidades vuelven al stock</label>
                      <ConfirmButton message={`¿Marcar el pedido ${o.id} como reembolsado? Sale de Ventas y Reportes y no se puede deshacer. Esto NO devuelve el dinero por sí solo.`} className="inline-flex min-h-10 items-center rounded-btn border px-3 text-sm hover:border-accent">Marcar reembolsado</ConfirmButton>
                    </form>
                  )}

                  <form action={saveOrderNote} className="flex flex-wrap items-end gap-2 md:col-span-2">
                    <input type="hidden" name="id" value={o.id} />
                    <label className="grow text-xs text-muted">
                      Nota interna
                      <input name="note" defaultValue={o.note ?? ""} placeholder="Solo la ves tú" className="field" />
                    </label>
                    <button className="btn-ghost text-sm">Guardar nota</button>
                    {(o.status === "pendiente" || o.status === "fallido") && (
                      <ConfirmButton
                        formAction={cancelOrderAction.bind(null, o.id)}
                        message={`¿Anular el pedido ${o.id}? Queda en la lista como anulado${o.stockHeld ? " y se devuelve el stock reservado" : ""}. No se puede deshacer.`}
                        className="ml-auto inline-flex min-h-10 items-center rounded-btn border px-3 text-sm hover:border-accent"
                      >
                        {o.stockHeld && o.status === "pendiente" ? "Anular y liberar stock" : "Anular pedido"}
                      </ConfirmButton>
                    )}
                    {deletable && (
                      <ConfirmButton
                        formAction={removeOrder.bind(null, o.id)}
                        message={sale ? `El pedido ${o.id} está ${o.status}. Si lo eliminas desaparece de Ventas y Reportes, NO devuelve stock y pierdes su historial. Si devolviste el dinero, usa «Marcar reembolsado». ¿Eliminarlo igual?` : `¿Eliminar el pedido ${o.id}? No se puede deshacer.`}
                        className="inline-flex min-h-10 items-center px-3 text-sm text-red-700 hover:underline dark:text-red-300"
                      >
                        Eliminar pedido
                      </ConfirmButton>
                    )}
                  </form>
                </div>
              </details>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
