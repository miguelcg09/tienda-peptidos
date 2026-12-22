"use client";

import { UseNotice } from "@/components/UseNotice";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { formatCLP } from "@/lib/products";
import { whatsappLink } from "@/lib/whatsapp";
import { ProductImage } from "@/components/ProductImage";

type Summary = {
  id: string;
  status: "pendiente" | "pagado" | "despachado" | "fallido" | "anulado" | "reembolsado";
  items: { variantId: string; name: string; qty: number; unitPrice: number }[];
  discount: number;
  shipping: number;
  total: number;
  emailHint: string;
};

function Exito() {
  const params = useSearchParams();
  const orderId = params.get("orden");
  const transfer = params.get("pago") === "transferencia";
  const { clear, settings, find } = useCart();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [missing, setMissing] = useState(!orderId);
  const [copied, setCopied] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // El carrito se vacía solo cuando el pedido existe y no falló el pago: abrir un enlace cualquiera, o volver
  // tras un pago rechazado, no debe borrar lo que el cliente tenía en el carrito.
  useEffect(() => {
    if (summary && ["pendiente", "pagado", "despachado"].includes(summary.status)) clear();
  }, [summary]); // eslint-disable-line react-hooks/exhaustive-deps

  // Con una pasarela real el pago se confirma por webhook unos segundos después:
  // se vuelve a consultar cada 3 s durante 2 minutos mientras siga pendiente (no aplica a transferencias).
  useEffect(() => {
    if (!orderId) return;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () => {
      fetch(`/api/orders/${encodeURIComponent(orderId)}`, { cache: "no-store" })
        .then(async (r) => {
          if (r.status === 404) return { notFound: true as const };
          return r.ok ? { summary: (await r.json()) as Summary } : {};
        })
        .then((res) => {
          if ("notFound" in res) return setMissing(true);
          const s = "summary" in res ? (res.summary ?? null) : null;
          setSummary(s);
          if (!transfer && s?.status === "pendiente" && tries++ < 40) timer = setTimeout(load, 3000);
        })
        .catch(() => setSummary(null));
    };
    load();
    return () => clearTimeout(timer);
  }, [orderId, transfer]);

  const pending = summary?.status === "pendiente";
  const closed = summary?.status === "anulado" || summary?.status === "reembolsado";
  const failed = summary?.status === "fallido" || closed;
  const paid = summary?.status === "pagado" || summary?.status === "despachado";
  const bank = [
    ["Banco", settings.bankName],
    ["Tipo de cuenta", settings.bankAccountType],
    ["N.º de cuenta", settings.bankAccount],
    ["Titular", settings.bankHolder],
    ["RUT", settings.bankRut],
    ["Correo", settings.bankEmail],
    ["Comentario", `Pedido ${orderId}`],
  ].filter(([, v]) => v);
  const bankText = bank.map(([k, v]) => `${k}: ${v}`).join("\n");
  const helpWa = whatsappLink(settings.whatsapp, `Hola, tengo una consulta sobre mi pedido ${orderId}.`);
  const wa = whatsappLink(settings.whatsapp, `Hola, envío el comprobante de transferencia del pedido ${orderId}.`);

  function copy() {
    navigator.clipboard?.writeText(`${bankText}\nMonto: ${summary ? formatCLP(summary.total) : ""}`).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function copyOne(k: string, v: string) {
    navigator.clipboard?.writeText(v).then(() => {
      setCopiedKey(k);
      setTimeout(() => setCopiedKey(null), 2000);
    });
  }

  if (missing) {
    return (
      <div className="animate-fade mx-auto max-w-xl px-4 py-20 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-tint/10 text-3xl text-muted" aria-hidden="true">?</div>
        <h1 className="t-page mt-6">Busca tu pedido con tu correo</h1>
        <p className="mt-3 text-muted">Por seguridad, el detalle solo se ve en el navegador donde compraste. Búscalo con su número y tu correo. Si acabas de pagar y no te llega la confirmación, escríbenos.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href={orderId ? `/pedido?orden=${encodeURIComponent(orderId)}` : "/pedido"} className="btn-primary">Buscar mi pedido</Link>
          <Link href="/productos" className="btn-ghost">Ver productos</Link>
        </div>
      </div>
    );
  }

  const title = closed
    ? `Pedido ${summary?.status}`
    : failed
    ? "El pago no se completó"
    : transfer && !paid
      ? "Pedido recibido: falta tu transferencia"
      : pending
        ? "Estamos confirmando tu pago"
        : "¡Gracias por tu compra!";

  const awaitingTransfer = transfer && !paid && !failed;
  const steps = [
    { n: "1", t: "Transfiere el total", d: "Desde tu banco, a la cuenta de abajo." },
    { n: "2", t: "Envía el comprobante", d: "Por WhatsApp o correo, con tu número de pedido." },
    { n: "3", t: "Despachamos", d: "Apenas confirmamos el abono te avisamos." },
  ];

  return (
    <div className="animate-fade mx-auto max-w-2xl px-4 py-12 md:py-16">
      {/* Encabezado: estado del pedido con su número bien visible */}
      <div className="overflow-hidden rounded-card border-2 bg-surface">
        <div className={`relative overflow-hidden px-5 py-7 md:px-8 md:py-8 ${failed ? "bg-red-50" : "bg-accent text-on-accent"}`}>
          {!failed && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-signal" />}
          <div className="flex items-center gap-4 md:gap-5">
            <div aria-hidden="true" className={`grid h-14 w-14 shrink-0 place-items-center rounded-full ${failed ? "bg-red-600 text-white" : "bg-on-accent text-accent"}`}>
              <StatusIcon kind={failed ? "x" : awaitingTransfer ? "bank" : pending ? "clock" : "check"} />
            </div>
            <div className="min-w-0">
              <p className={`font-mono text-xs uppercase tracking-[0.14em] ${failed ? "text-red-800/70" : "opacity-80"}`}>Pedido <span className="break-all font-bold">{orderId}</span></p>
              <h1 className={`t-h2 mt-1 ${failed ? "text-red-900" : ""}`}>{title}</h1>
            </div>
          </div>
          {paid && summary && (
            <p className="mt-5 inline-flex flex-wrap items-center gap-x-2 rounded-full bg-on-accent/12 px-3.5 py-1.5 text-sm font-semibold">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-signal" />Pago confirmado · {formatCLP(summary.total)}
            </p>
          )}
        </div>

        {/* Avance del pedido */}
        {!failed && (
          <ol className="grid grid-cols-4 border-b-2 px-3 py-5 md:px-6" aria-label="Estado del pedido">
            {[
              { t: "Pedido recibido", done: true },
              { t: transfer ? "Transferencia" : "Pago", done: paid, now: !paid },
              { t: "Preparación", done: summary?.status === "despachado", now: paid && summary?.status !== "despachado" },
              { t: "En camino", done: false, now: summary?.status === "despachado" },
            ].map((st, i) => (
              <li key={st.t} className="relative flex flex-col items-center text-center">
                {i > 0 && <span aria-hidden="true" className={`absolute right-1/2 top-3.5 h-0.5 w-full ${st.done || st.now ? "bg-accent" : "bg-line"}`} />}
                <span className={`relative grid h-7 w-7 place-items-center rounded-full border-2 text-xs font-bold ${st.done ? "border-accent bg-accent text-on-accent" : st.now ? "border-accent bg-surface text-accent" : "border-line bg-surface text-muted"}`}>
                  {st.done ? <StatusIcon kind="check" size={14} /> : i + 1}
                </span>
                <span className={`mt-2 text-[11px] leading-tight sm:text-xs ${st.done || st.now ? "font-semibold text-fg" : "text-muted"}`}>{st.t}</span>
                {st.now && <span className="sr-only">(paso actual)</span>}
              </li>
            ))}
          </ol>
        )}

        <div className="px-5 py-5 text-sm md:px-8">
          {failed ? (
            closed ? <p className="text-muted">Este pedido está cerrado. Si tienes dudas, escríbenos con su número.</p> : <p className="text-muted">No se realizó ningún cobro. Puedes volver al carrito e intentarlo con otro medio de pago.</p>
          ) : awaitingTransfer ? (
            <p className="text-muted">Tu pedido fue recibido. {summary && <>También te enviamos estos datos a <strong className="text-fg">{summary.emailHint}</strong>.</>}</p>
          ) : (
            <ul className="space-y-3">
              {[
                { k: "mail" as const, t: pending ? "Estamos confirmando tu pago con el banco" : "Te enviamos la confirmación", d: summary ? <>Revisa <strong className="text-fg">{summary.emailHint}</strong> (también la carpeta de spam).</> : "Te llegará por correo." },
                { k: "box" as const, t: "Preparamos tu pedido", d: "Lo empacamos con cuidado y te avisamos cuando salga." },
                { k: "truck" as const, t: "Número de seguimiento", d: "Te llega por correo apenas despachamos, para seguir el envío." },
              ].map((x) => (
                <li key={x.t} className="flex gap-3">
                  <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-menta text-accent"><StatusIcon kind={x.k} size={18} /></span>
                  <span className="min-w-0"><span className="block font-semibold text-fg">{x.t}</span><span className="text-muted">{x.d}</span></span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {!failed && <UseNotice className="mt-4" />}

      {awaitingTransfer && (
        <section className="mt-6 overflow-hidden rounded-card border-2 border-accent bg-surface" data-testid="transferencia" aria-labelledby="transferencia-titulo">
          {/* Monto destacado y plazo de reserva */}
          <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-accent/20 bg-menta px-5 py-5 md:px-7">
            <div>
              <h2 id="transferencia-titulo" className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-accent">Monto a transferir</h2>
              <p className="mt-1 font-display text-4xl font-bold tracking-[-0.03em] text-accent tabular-nums">{summary ? formatCLP(summary.total) : "—"}</p>
            </div>
            <p className="flex items-center gap-2 rounded-full border-2 border-accent bg-surface px-3 py-1.5 text-sm font-semibold text-accent">
              <span aria-hidden="true">⏱</span> Reservado por 24 horas
            </p>
          </div>

          {/* Pasos */}
          <ol className="grid gap-px border-b-2 bg-line sm:grid-cols-3">
            {steps.map((s) => (
              <li key={s.n} className="flex gap-3 bg-surface px-5 py-4">
                <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-fg font-mono text-sm font-bold text-bg">{s.n}</span>
                <span className="min-w-0 text-sm"><span className="block font-semibold text-fg">{s.t}</span><span className="text-muted">{s.d}</span></span>
              </li>
            ))}
          </ol>

          {/* Datos de la cuenta, cada uno con su botón de copiar */}
          <div className="px-5 py-5 md:px-7">
            <dl className="divide-y-2 rounded-card border-2">
              {bank.map(([k, v]) => (
                <div key={k} className="flex items-center gap-3 px-4 py-2.5">
                  <dt className="w-32 shrink-0 text-sm text-muted">{k}</dt>
                  <dd className="min-w-0 grow font-medium [overflow-wrap:anywhere]">{v}</dd>
                  <button type="button" onClick={() => copyOne(k, v)} className="shrink-0 rounded-btn px-2 py-1 font-mono text-xs uppercase tracking-[0.08em] text-accent hover:bg-accent/10" aria-label={`Copiar ${k}`}>
                    {copiedKey === k ? "Copiado ✓" : "Copiar"}
                  </button>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-sm text-muted">
              Pon el número de pedido en el comentario de la transferencia y envíanos el comprobante. Reservamos tu pedido por 24 horas y lo despachamos apenas confirmemos el abono.
            </p>
            <div className="mt-5 grid gap-2 sm:grid-cols-3">
              {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn-primary text-sm sm:col-span-1">Enviar por WhatsApp</a>}
              <a href={`mailto:${settings.bankEmail || settings.email}?subject=${encodeURIComponent(`Comprobante pedido ${orderId}`)}`} className="btn-ghost text-sm">Enviar por correo</a>
              <button type="button" onClick={copy} className="btn-ghost text-sm">{copied ? "Copiado ✓" : "Copiar todos los datos"}</button>
            </div>
          </div>
        </section>
      )}

      {summary && (
        <section className="mt-6 rounded-card border-2 bg-surface px-5 py-5 text-sm md:px-7" aria-labelledby="resumen-titulo">
          <h2 id="resumen-titulo" className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-muted">Resumen del pedido</h2>
          <ul className="mt-3 space-y-2">
            {summary.items.map((i) => {
              const f = find(i.variantId);
              return (
                <li key={i.variantId} className="flex items-center justify-between gap-4">
                  <span className="flex min-w-0 items-center gap-3">
                    {f && <span className="h-14 w-11 shrink-0 rounded-btn border bg-surface p-1"><ProductImage product={f.product} variant={f.variant} className="h-full w-full" /></span>}
                    <span className="min-w-0 break-words">{i.name} <span className="text-muted">× {i.qty}</span></span>
                  </span>
                  <span className="shrink-0 tabular-nums">{formatCLP(i.unitPrice * i.qty)}</span>
                </li>
              );
            })}
            {summary.discount > 0 && (
              <li className="flex justify-between border-t-2 pt-2 text-accent"><span>Descuento</span><span className="tabular-nums">-{formatCLP(summary.discount)}</span></li>
            )}
            <li className={`flex justify-between text-muted ${summary.discount > 0 ? "" : "border-t-2 pt-2"}`}>
              <span>Envío</span><span className="tabular-nums">{summary.shipping ? formatCLP(summary.shipping) : "Gratis"}</span>
            </li>
            <li className="flex justify-between border-t-2 pt-2 text-base font-bold"><span>Total</span><span className="tabular-nums">{formatCLP(summary.total)}</span></li>
          </ul>
        </section>
      )}

      {params.get("modo") === "prueba" && (
        <p className="mt-4 rounded-btn bg-amber-400/10 p-3 text-sm text-amber-800">Modo de prueba: no se realizó ningún cobro.</p>
      )}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href={failed ? "/carrito" : "/productos"} className="btn-primary">{failed ? "Volver al carrito" : "Seguir comprando"}</Link>
        {orderId && !failed && <Link href={`/pedido?orden=${encodeURIComponent(orderId)}`} className="btn-ghost">Seguir mi pedido</Link>}
      </div>
      {helpWa && !awaitingTransfer && (
        <p className="mt-5 text-center text-sm text-muted">¿Dudas con tu pedido? <a href={helpWa} target="_blank" rel="noreferrer" className="font-semibold text-accent underline-offset-4 hover:underline">Escríbenos por WhatsApp</a></p>
      )}
    </div>
  );
}

export default function Page() {
  return <Suspense><Exito /></Suspense>;
}

// Íconos de trazo para el estado del pedido (sin emojis ni caracteres sueltos).
function StatusIcon({ kind, size = 26 }: { kind: "check" | "x" | "clock" | "bank" | "mail" | "box" | "truck"; size?: number }) {
  const d: Record<typeof kind, React.ReactNode> = {
    check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
    x: <path d="M6 6l12 12M18 6L6 18" />,
    clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
    bank: <><path d="M3.5 9.5L12 4.5l8.5 5" /><path d="M5.5 10v7M10 10v7M14 10v7M18.5 10v7M3.5 19.5h17" /></>,
    mail: <><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="M4 7l8 6 8-6" /></>,
    box: <><path d="M3.5 7.5L12 3.5l8.5 4v9L12 20.5l-8.5-4z" /><path d="M3.5 7.5L12 11.5l8.5-4M12 11.5v9" /></>,
    truck: <><path d="M3 6.5h11v9H3zM14 9.5h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.8" /><circle cx="17.5" cy="17.5" r="1.8" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={kind === "check" || kind === "x" ? 2.8 : 1.9} strokeLinecap="round" strokeLinejoin="round">{d[kind]}</svg>;
}
