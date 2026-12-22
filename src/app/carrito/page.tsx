"use client";

import { UseNotice } from "@/components/UseNotice";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { whatsappLink } from "@/lib/whatsapp";
import { formatCLP } from "@/lib/products";
import { ProductImage } from "@/components/ProductImage";
import { WaterUpsell } from "@/components/WaterUpsell";
import { shippingRange } from "@/lib/config";
import { regiones } from "@/lib/comunas";
import { MinOrderNote, useMinOrderGap } from "@/components/MinOrderNote";

export default function Carrito() {
  const { lines, subtotal, shipping, setQty, remove, find, ready, settings } = useCart();
  const gap = useMinOrderGap();
  const range = shippingRange(settings, regiones);
  const varies = shipping > 0 && range.min !== range.max;
  // La pasarela devuelve aquí al cliente cuando el pago no se completó (?pago=rechazado).
  const [rejected, setRejected] = useState<{ order: string } | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("pago") === "rechazado") setRejected({ order: (q.get("orden") ?? "").replace(/[^A-Z0-9-]/gi, "").slice(0, 40) });
  }, []);

  if (!ready) return <div className="mx-auto max-w-3xl px-4 py-24 text-center text-muted" role="status">Cargando tu carrito…</div>;
  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        {rejected && <RejectedNotice order={rejected.order} whatsapp={settings.whatsapp} empty />}
        <h1 className="t-page">Tu carrito está vacío</h1>
        <Link href="/productos" className="btn-primary mt-6">
          Ver productos
        </Link>
      </div>
    );
  }

  return (
    <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0">
        <h1 className="t-page">Carrito</h1>
        {rejected && <RejectedNotice order={rejected.order} whatsapp={settings.whatsapp} />}
        <ul className="mt-6 divide-y-2 rounded-card border">
          {lines.map((line) => {
            const found = find(line.variantId);
            if (!found) return null;
            const { product, variant } = found;
            return (
              <li key={line.variantId} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
                <div className="h-24 w-16 shrink-0 rounded-btn bg-surface border p-1">
                  <ProductImage product={product} className="h-full w-full" />
                </div>
                <div className="min-w-0 flex-1 basis-40">
                  <Link href={`/productos/${product.slug}`} className="break-words font-medium hover:text-accent">{product.name}</Link>
                  <p className="break-words text-sm text-muted">{variant.label} · {formatCLP(variant.price)}</p>
                  <button onClick={() => remove(line.variantId)} aria-label={`Eliminar ${product.name} del carrito`} className="mt-1 min-h-8 pr-3 text-xs text-muted hover:text-red-500">Eliminar</button>
                </div>
                <div className="flex items-center rounded-btn border">
                  <button onClick={() => setQty(line.variantId, line.qty - 1)} className="px-3 py-2" aria-label={`Quitar uno de ${product.name}`}>−</button>
                  <span className="w-8 text-center text-sm">{line.qty}</span>
                  <button onClick={() => setQty(line.variantId, line.qty + 1)} className="px-3 py-2" aria-label={`Agregar uno de ${product.name}`}>+</button>
                </div>
                <p className="ml-auto min-w-24 text-right font-semibold">{formatCLP(variant.price * line.qty)}</p>
              </li>
            );
          })}
        </ul>
      </div>
      <aside className="h-fit rounded-card bg-surface border p-6">
        <WaterUpsell where="carrito" />
        <h2 className="mt-4 font-semibold first:mt-0">Resumen</h2>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatCLP(subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Envío</dt><dd>{shipping === 0 ? "Gratis" : varies ? `Desde ${formatCLP(range.min)}` : formatCLP(shipping)}</dd></div>
          <div className="flex justify-between border-t-2 pt-2 text-base font-semibold"><dt>{varies ? "Total estimado" : "Total"}</dt><dd>{formatCLP(subtotal + (varies ? range.min : shipping))}</dd></div>
        </dl>
        {varies && <p className="mt-2 text-xs text-muted">El envío exacto se calcula con tu región y comuna en el siguiente paso.</p>}
        <MinOrderNote className="mt-4" />
        <UseNotice className="mt-4" />
        {gap ? (
          <button type="button" disabled className="btn-primary mt-6 w-full">Continuar al pago</button>
        ) : (
          <Link href="/checkout" className="btn-primary mt-6 w-full">
            Continuar al pago
          </Link>
        )}
      </aside>
    </div>
  );
}

// Aviso cuando la pasarela devuelve al cliente sin pago (rechazado o anulado).
// Se muestra también con el carrito vacío: si el cliente vuelve en otro navegador o
// el carrito se borró, igual debe saber que no se le cobró.
function RejectedNotice({ order, whatsapp, empty = false }: { order: string; whatsapp: string; empty?: boolean }) {
  const wa = whatsappLink(whatsapp, order ? `Hola, tuve un problema al pagar el pedido ${order}.` : "Hola, tuve un problema al pagar con tarjeta.");
  const causes = ["Fondos o cupo insuficiente", "Datos de la tarjeta o clave del banco incorrectos", "Cancelaste el pago o pasó el tiempo límite"];
  return (
    <section role="alert" aria-labelledby="pago-titulo" className={`animate-fade overflow-hidden rounded-card border-2 border-red-200 bg-surface text-left ${empty ? "mx-auto mb-10 max-w-xl" : "mt-5"}`}>
      <div className="flex items-center gap-4 bg-red-50 px-5 py-5 md:px-6">
        <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-red-600 text-white">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </span>
        <div className="min-w-0">
          {order && <p className="font-mono text-xs uppercase tracking-[0.14em] text-red-800/70">Pedido <span className="break-all font-bold">{order}</span></p>}
          <h2 id="pago-titulo" className="t-h2 mt-0.5 text-red-900">Tu pago no se completó</h2>
        </div>
      </div>
      <div className="px-5 py-5 md:px-6">
        <p className="flex items-start gap-2 text-[15px] font-semibold text-fg">
          <svg aria-hidden="true" className="mt-0.5 shrink-0 text-accent" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></svg>
          No se hizo ningún cargo a tu tarjeta.
        </p>
        <p className="mt-4 font-mono text-xs uppercase tracking-[0.14em] text-muted">Causas frecuentes</p>
        <ul className="mt-2 space-y-1.5 text-sm text-muted">
          {causes.map((c) => (
            <li key={c} className="flex items-start gap-2"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-muted/60" />{c}</li>
          ))}
        </ul>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <Link href={empty ? "/productos" : "/checkout"} className="btn-primary text-sm">{empty ? "Volver a la tienda" : "Intentar de nuevo"}</Link>
          {wa ? (
            <a href={wa} target="_blank" rel="noreferrer" className="btn-ghost text-sm">Ayuda por WhatsApp</a>
          ) : (
            <Link href="/checkout" className="btn-ghost text-sm">Pagar por transferencia</Link>
          )}
        </div>
        <p className="mt-3 text-xs text-muted">{empty ? "Vuelve a agregar los productos y elige otra tarjeta o transferencia." : "Tu carrito sigue aquí. Puedes probar con otra tarjeta o elegir transferencia."}</p>
      </div>
    </section>
  );
}
