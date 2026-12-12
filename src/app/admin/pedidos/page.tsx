import { listOrders } from "@/lib/orders";
import { formatCLP } from "@/lib/products";
import { confirmTransfer, remindTransfer, removeOrder, saveOrderNote, shipOrder, shipStageAction } from "../actions";
import { SHIP_STAGES } from "@/lib/ship-stages";
import { ConfirmButton } from "../ConfirmButton";
import { requirePage } from "@/lib/admin";

export const dynamic = "force-dynamic";

const tone: Record<string, string> = {
  pagado: "bg-accent/15 text-accent",
  despachado: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  pendiente: "bg-amber-400/15 text-amber-700 dark:text-amber-300",
  fallido: "bg-red-500/15 text-red-600 dark:text-red-300",
};

// Enlace de WhatsApp al teléfono del cliente (números chilenos de 9 dígitos sin código de país → +56).
function customerWa(phone: string, text: string) {
  let d = phone.replace(/\D/g, "");
  if (d.length === 9) d = `56${d}`;
  if (d.length === 8) d = `569${d}`;
  return d.length >= 10 ? `https://wa.me/${d}?text=${encodeURIComponent(text)}` : null;
}

export default async function Pedidos({ searchParams }: { searchParams: Promise<{ recordatorio?: string; orden?: string }> }) {
  await requirePage();
  const { recordatorio, orden } = await searchParams;
  const orders = await listOrders(200);
  const fmtDate = (iso: string) => new Date(iso).toLocaleString("es-CL", { timeZone: "America/Santiago" });

  return (
    <div>
      <h1 className="font-display text-3xl font-bold">Pedidos</h1>
      <p className="mt-1 text-sm text-muted">{orders.length} pedidos, del más reciente al más antiguo.</p>
      {recordatorio === "ok" && <p role="status" className="mt-4 rounded-lg bg-accent/10 p-3 text-sm text-accent">Recordatorio enviado por correo{orden ? ` (pedido ${orden})` : ""}.</p>}
      {recordatorio === "error" && <p role="status" className="mt-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-800 dark:text-red-200">No se pudo enviar el correo. Revisa que RESEND_API_KEY esté en Vercel, o escríbele por WhatsApp.</p>}
      {orders.length === 0 ? (
        <p className="mt-10 text-muted">Todavía no hay pedidos.</p>
      ) : (
        <div className="mt-8 space-y-3">
          {orders.map((o) => {
            const deletable = o.paymentRef === "modo-prueba" || o.status === "pendiente" || o.status === "fallido";
            return (
              <details key={o.id} className="rounded-2xl border bg-surface">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4 text-sm">
                  <span className="font-mono font-semibold">{o.id}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tone[o.status]}`}>{o.status}</span>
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
                    <form action={confirmTransfer} className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 md:col-span-2">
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

                  {o.status === "despachado" && (
                    <div className="rounded-xl border p-3 md:col-span-2" data-testid="etapas">
                      <p className="text-xs text-muted">Etapa del envío (míralo en el seguimiento del courier y márcalo aquí; el cliente lo ve en «Seguir mi pedido»):</p>
                      <ol className="mt-2 flex flex-wrap gap-2">
                        {SHIP_STAGES.map((st) => {
                          const ev = o.shipEvents.find((e) => e.stage === st.id);
                          return (
                            <li key={st.id}>
                              <form action={shipStageAction} className="flex items-center gap-2 rounded-lg border px-2 py-1">
                                <input type="hidden" name="id" value={o.id} />
                                <input type="hidden" name="stage" value={st.id} />
                                <button className={`inline-flex min-h-9 items-center rounded-full px-3 text-sm ${ev ? "bg-accent text-on-accent" : "border hover:border-accent"}`} aria-pressed={Boolean(ev)}>
                                  {ev ? "✓ " : ""}{st.label}
                                </button>
                                <label className="flex items-center gap-1 text-xs text-muted"><input type="checkbox" name="avisar" defaultChecked={!ev} />avisar</label>
                                {ev && <span className="text-xs text-muted">{fmtDate(ev.at)}</span>}
                              </form>
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  )}

                  {o.status === "pagado" && (
                    <form action={shipOrder} className="flex flex-wrap items-end gap-2 rounded-xl border p-3 md:col-span-2">
                      <input type="hidden" name="id" value={o.id} />
                      <label className="grow text-xs text-muted">
                        Número de seguimiento (Chilexpress, Starken, Blue…)
                        <input name="tracking" required placeholder="Ej: 123456789" className="field" />
                      </label>
                      <button className="btn-primary text-sm">Marcar despachado y avisar al cliente</button>
                    </form>
                  )}

                  <form action={saveOrderNote} className="flex flex-wrap items-end gap-2 md:col-span-2">
                    <input type="hidden" name="id" value={o.id} />
                    <label className="grow text-xs text-muted">
                      Nota interna
                      <input name="note" defaultValue={o.note ?? ""} placeholder="Solo la ves tú" className="field" />
                    </label>
                    <button className="btn-ghost text-sm">Guardar nota</button>
                    {deletable && (
                      <ConfirmButton
                        formAction={removeOrder.bind(null, o.id)}
                        message={o.status === "pendiente" && o.stockHeld ? `¿Anular el pedido ${o.id}? Se devuelve el stock reservado y el pedido se elimina.` : `¿Eliminar el pedido ${o.id}? No se puede deshacer.`}
                        className="ml-auto inline-flex min-h-10 items-center px-3 text-sm text-red-700 hover:underline dark:text-red-300"
                      >
                        {o.status === "pendiente" && o.stockHeld ? "Anular pedido y liberar stock" : "Eliminar pedido"}
                      </ConfirmButton>
                    )}
                  </form>
                </div>
              </details>
            );
          })}
        </div>
      )}
    </div>
  );
}
