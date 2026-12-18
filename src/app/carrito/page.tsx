"use client";

import { UseNotice } from "@/components/UseNotice";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "@/components/CartProvider";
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
  const [rejected, setRejected] = useState(false);
  useEffect(() => setRejected(new URLSearchParams(window.location.search).get("pago") === "rechazado"), []);

  if (!ready) return <div className="mx-auto max-w-3xl px-4 py-24 text-center text-muted" role="status">Cargando tu carrito…</div>;
  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        {rejected && <RejectedNotice empty />}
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
        {rejected && <RejectedNotice />}
        <ul className="mt-6 divide-y-2 rounded-card border">
          {lines.map((line) => {
            const found = find(line.variantId);
            if (!found) return null;
            const { product, variant } = found;
            return (
              <li key={line.variantId} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
                <div className="h-24 w-16 shrink-0 rounded-lg bg-surface border p-1">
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
function RejectedNotice({ empty = false }: { empty?: boolean }) {
  return (
    <div role="alert" className={`${empty ? "mx-auto mb-8 max-w-xl text-left" : "mt-4"} rounded-card border-2 border-red-600 bg-red-50 px-4 py-3 text-sm text-red-900`}>
      <p className="font-semibold">El pago no se completó</p>
      <p className="mt-1">
        {empty
          ? "No se hizo ningún cargo a tu tarjeta. Puedes volver a agregar los productos e intentarlo de nuevo, o elegir transferencia."
          : "No se hizo ningún cargo a tu tarjeta. Tu carrito sigue aquí: puedes intentarlo de nuevo o elegir transferencia."}
      </p>
    </div>
  );
}
