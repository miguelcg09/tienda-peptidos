"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { formatCLP } from "@/lib/products";
import { activeCouriers, courierCost } from "@/lib/config";
import { bluexZone, zoneLabel } from "@/lib/bluex";
import { readRef } from "@/components/RefCapture";
import { isValidRut } from "@/lib/rut";
import { MinOrderNote, useMinOrderGap } from "@/components/MinOrderNote";
import { whatsappLink } from "@/lib/whatsapp";
import { AddressPicker } from "@/components/AddressPicker";

type Method = "transferencia" | "tarjeta";
type Coupon = { code: string; discount: number; description: string };

export default function Checkout() {
  const { lines, subtotal, find, settings, ready } = useCart();
  const gap = useMinOrderGap();
  const [region, setRegion] = useState("Metropolitana");
  const [comuna, setComuna] = useState("");
  const couriers = activeCouriers(settings);
  const [courierId, setCourierId] = useState("");
  const courier = couriers.find((c) => c.id === courierId);
  const { payments } = settings;
  const methods: Method[] = [...(payments.transfer ? (["transferencia"] as const) : []), ...(payments.card ? (["tarjeta"] as const) : [])];
  const [method, setMethod] = useState<Method>(methods[0] ?? "transferencia");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [couponMsg, setCouponMsg] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [referral, setReferral] = useState("");
  useEffect(() => { setReferral((r) => r || readRef()); }, []);
  const errorRef = useRef<HTMLParagraphElement>(null);

  // Al aparecer un error, el foco va al mensaje: así se lee y se ve aunque el botón de pago esté fuera de pantalla.
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);

  // El descuento se muestra aquí; al crear el pedido el servidor lo vuelve a calcular.
  const discount = coupon ? Math.min(coupon.discount, subtotal) : 0;
  const afterDiscount = subtotal - discount;
  const shipping = courierCost(settings, courier, region, afterDiscount, comuna);
  const total = afterDiscount + shipping;

  // Mientras se lee el carrito guardado no se muestra «vacío» (parpadeaba antes de cargar).
  if (!ready) return <div className="mx-auto max-w-3xl px-4 py-24 text-center text-muted" role="status">Cargando tu carrito…</div>;
  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="t-h2">No hay productos en tu carrito</h1>
        <Link href="/productos" className="mt-6 inline-block text-accent underline">Ver productos</Link>
      </div>
    );
  }

  async function applyCoupon() {
    const code = couponInput.trim();
    if (!code) return;
    setCouponBusy(true);
    setCouponMsg("");
    try {
      const r = await fetch("/api/cupon", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, subtotal }) });
      const data = (await r.json()) as Coupon & { error?: string };
      if (!r.ok) {
        setCoupon(null);
        setCouponMsg(data.error ?? "Cupón no válido");
      } else {
        setCoupon(data);
        setCouponMsg(`Cupón aplicado: ${data.description}.`);
      }
    } catch {
      setCouponMsg("No pudimos validar el cupón. Intenta de nuevo.");
    } finally {
      setCouponBusy(false);
    }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = new FormData(e.currentTarget);
    const customer = Object.fromEntries(form.entries()) as Record<string, string>;
    if (!isValidRut(customer.rut)) return setError("RUT no válido: revisa el dígito verificador (el número o la K después del guion).");
    if (couriers.length > 0 && !courier) return setError("Elige cómo quieres recibir tu pedido.");
    customer.courier = courier?.id ?? "";
    customer.coupon = coupon?.code ?? "";
    customer.referral = referral.trim();
    customer.paymentMethod = method;

    setLoading(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines, customer }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo crear el pedido");
      window.location.href = data.redirectUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado");
      setLoading(false);
    }
  }

  const input = "field";
  const waText = `Hola, quiero hacer un pedido: ${lines
    .map((l) => { const f = find(l.variantId); return f ? `${f.product.name} ${f.variant.label} ×${l.qty}` : ""; })
    .filter(Boolean)
    .join(", ")}.`;
  const wa = whatsappLink(settings.whatsapp, waText);

  return (
    <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_360px]">
      <form onSubmit={onSubmit} className="space-y-8">
        <h1 className="t-page">Finalizar compra</h1>
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-2 font-semibold">Datos de contacto</legend>
          <label className="text-sm sm:col-span-2">Nombre completo<input name="name" required minLength={2} maxLength={120} autoComplete="name" className={input} /></label>
          <label className="text-sm">Correo electrónico<input name="email" type="email" required maxLength={254} autoComplete="email" pattern="[^\s@]+@[^\s@]+\.[^\s@]{2,}" title="Escribe un correo completo, por ejemplo nombre@correo.cl" className={input} /></label>
          <label className="text-sm">Teléfono<input name="phone" type="tel" required maxLength={30} autoComplete="tel" pattern="[0-9+\(\)\s\-]{8,30}" title="Escribe un teléfono con al menos 8 números, por ejemplo +56 9 1234 5678" placeholder="+56 9" className={input} /></label>
          <label className="text-sm">RUT<input name="rut" required maxLength={14} placeholder="12.345.678-9" className={input} /></label>
        </fieldset>
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-2 font-semibold">Dirección de despacho</legend>
          <AddressPicker onRegion={setRegion} onComuna={setComuna} />
        </fieldset>

        {couriers.length > 0 && (
          <fieldset data-testid="couriers">
            <legend className="mb-1 font-semibold">Método de envío</legend>
            <p className="mb-3 text-xs text-muted">{settings.bluex?.active
              ? <>Precio Blue Express desde Santiago a {comuna ? `${comuna}, ` : ""}{region === "Metropolitana" ? "Región Metropolitana" : region} ({zoneLabel[bluexZone(settings.bluex, region, comuna)]}).</>
              : <>Precios para {region === "Metropolitana" ? "la Región Metropolitana" : `la región de ${region}`}.</>}</p>
            <div className="grid gap-2">
              {couriers.map((c) => {
                const cost = courierCost(settings, c, region, afterDiscount, comuna);
                const on = c.id === courierId;
                return (
                  <label key={c.id} className={`flex cursor-pointer items-center gap-3 rounded-card border-2 p-3 text-sm transition ${on ? "border-accent bg-accent/5" : "hover:border-accent"}`}>
                    <input type="radio" name="courierPick" value={c.id} checked={on} onChange={() => setCourierId(c.id)} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{c.name}</span>
                      {c.note && <span className="block text-xs text-muted">{c.note}</span>}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">{cost === 0 ? "Gratis" : formatCLP(cost)}</span>
                  </label>
                );
              })}
            </div>
            {courier?.pickup && (
              <label className="mt-3 block text-sm">{settings.bluex?.active ? "¿En qué Punto Blue Express o Copec retiras?" : "¿En qué sucursal retiras?"}
                <input name="branch" required maxLength={120} placeholder={settings.bluex?.active ? "Ej.: Copec Av. Providencia 1234" : "Ej.: Starken, sucursal Providencia"} className="field" />
                {settings.bluex?.active && <span className="mt-1 block text-xs text-muted">Búscalo en el <a href="https://www.blue.cl/lockers-puntos/encuentra-tu-punto" target="_blank" rel="noreferrer" className="underline">mapa de puntos de Blue Express</a>.</span>}
              </label>
            )}
          </fieldset>
        )}

        <fieldset>
          <legend className="mb-3 font-semibold">Medio de pago</legend>
          {methods.length === 0 ? (
            <div className="rounded-card border p-4 text-sm">
              <p>Los pagos en línea se habilitan muy pronto. Mientras tanto, escríbenos por WhatsApp o correo y coordinamos tu pedido.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn-primary text-sm">Pedir por WhatsApp</a>}
                <a href={`mailto:${settings.email}?subject=Pedido&body=${encodeURIComponent(waText)}`} className="btn-ghost text-sm">Pedir por correo</a>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {payments.transfer && (
                <label className={`cursor-pointer rounded-card border p-4 text-sm transition ${method === "transferencia" ? "border-accent ring-2 ring-accent/30" : "hover:border-accent"}`}>
                  <span className="flex items-center gap-2 font-semibold">
                    <input type="radio" name="paymentMethod" value="transferencia" checked={method === "transferencia"} onChange={() => setMethod("transferencia")} />
                    Transferencia bancaria
                  </span>
                  <span className="mt-1 block text-xs text-muted">Te mostramos los datos al confirmar. Despachamos apenas veamos el abono.</span>
                </label>
              )}
              {payments.card && (
                <label className={`cursor-pointer rounded-card border p-4 text-sm transition ${method === "tarjeta" ? "border-accent ring-2 ring-accent/30" : "hover:border-accent"}`}>
                  <span className="flex items-center gap-2 font-semibold">
                    <input type="radio" name="paymentMethod" value="tarjeta" checked={method === "tarjeta"} onChange={() => setMethod("tarjeta")} />
                    Tarjeta o Webpay{payments.test && " (modo de prueba)"}
                  </span>
                  <span className="mt-1 block text-xs text-muted">Crédito, débito y otros medios en la pasarela segura.</span>
                </label>
              )}
            </div>
          )}
        </fieldset>

        <label className="flex gap-3 rounded-card border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-900 dark:text-amber-100">
          <input type="checkbox" name="researchAck" required className="mt-1" />
          <span>
            Declaro ser mayor de 18 años y que los productos serán usados exclusivamente con fines de investigación,
            no para consumo humano. Acepto los <Link href="/terminos" className="underline">términos y condiciones</Link>, la <Link href="/envios" className="underline">política de envíos y devoluciones</Link> y la <Link href="/privacidad" className="underline">política de privacidad</Link>.
          </span>
        </label>
        {error && <p ref={errorRef} role="alert" tabIndex={-1} className="rounded-btn bg-red-500/10 p-3 text-sm text-red-800 outline-none dark:text-red-200">{error}</p>}
        <MinOrderNote />
        <button disabled={loading || methods.length === 0 || gap > 0} className="btn-primary w-full">
          {loading
            ? method === "transferencia" ? "Creando tu pedido…" : "Redirigiendo al pago…"
            : method === "transferencia" ? `Confirmar pedido · ${formatCLP(total)}` : `Pagar ${formatCLP(total)}`}
        </button>
        <p className="text-center text-xs text-muted">
          {method === "transferencia" ? "Verás los datos para transferir en pantalla y en tu correo." : "Serás redirigido a la pasarela de pago segura."}
        </p>
      </form>

      <aside className="h-fit rounded-card border bg-surface p-6">
        <h2 className="font-semibold">Tu pedido</h2>
        <ul className="mt-4 space-y-3 text-sm">
          {lines.map((l) => {
            const f = find(l.variantId);
            if (!f) return null;
            return (
              <li key={l.variantId} className="flex justify-between gap-3">
                <span className="min-w-0 break-words">{f.product.name} {f.variant.label} × {l.qty}</span>
                <span className="shrink-0">{formatCLP(f.variant.price * l.qty)}</span>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 border-t-2 pt-4">
          <p className="text-xs text-muted">¿Tienes un cupón?</p>
          <div className="mt-1 flex gap-2">
            <input
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void applyCoupon(); } }}
              placeholder="CÓDIGO"
              aria-label="Cupón de descuento"
              className="field mt-0 min-w-0 flex-1 uppercase"
            />
            <button type="button" onClick={() => void applyCoupon()} disabled={couponBusy || !couponInput.trim()} className="shrink-0 rounded-card border px-3 text-sm transition hover:border-accent disabled:opacity-50">
              {couponBusy ? "…" : "Aplicar"}
            </button>
          </div>
          {couponMsg && <p role="status" className={`mt-2 text-xs ${coupon ? "text-accent" : "text-red-800 dark:text-red-200"}`} data-testid="cupon-msg">{couponMsg}</p>}
          <label className="mt-4 block text-xs text-muted">¿Te atendió un vendedor? Código de referido (opcional)
            <input
              value={referral}
              onChange={(e) => setReferral(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""))}
              maxLength={40}
              placeholder="CÓDIGO DEL VENDEDOR"
              data-testid="referido"
              className="field mt-1 uppercase"
            />
          </label>
        </div>

        <dl className="mt-4 space-y-2 border-t-2 pt-4 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatCLP(subtotal)}</dd></div>
          {discount > 0 && <div className="flex justify-between text-accent"><dt>Descuento ({coupon?.code})</dt><dd>-{formatCLP(discount)}</dd></div>}
          <div className="flex justify-between gap-3"><dt>Envío{courier ? ` · ${courier.name}` : ""}</dt><dd>{couriers.length > 0 && !courier ? "Elige un método" : shipping === 0 ? "Gratis" : formatCLP(shipping)}</dd></div>
          <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd data-testid="total">{formatCLP(total)}</dd></div>
        </dl>
      </aside>
    </div>
  );
}
