"use client";

import { UseNotice } from "@/components/UseNotice";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { formatCLP } from "@/lib/products";
import { whatsappLink } from "@/lib/whatsapp";

type Summary = {
  id: string;
  status: "pendiente" | "pagado" | "despachado" | "fallido";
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
  const { clear, settings } = useCart();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [missing, setMissing] = useState(!orderId);
  const [copied, setCopied] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // El carrito se vacía solo cuando el pedido existe y no falló el pago: abrir un enlace cualquiera, o volver
  // tras un pago rechazado, no debe borrar lo que el cliente tenía en el carrito.
  useEffect(() => {
    if (summary && summary.status !== "fallido") clear();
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
  const failed = summary?.status === "fallido";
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
        <h1 className="t-page mt-6">No encontramos este pedido</h1>
        <p className="mt-3 text-muted">Revisa el enlace de tu correo de confirmación o busca tu pedido con su número. Si acabas de pagar y no ves el correo, escríbenos.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/pedido" className="btn-primary">Buscar mi pedido</Link>
          <Link href="/productos" className="btn-ghost">Ver productos</Link>
        </div>
      </div>
    );
  }

  const title = failed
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
        <div className={`flex items-center gap-4 px-5 py-5 md:px-7 ${failed ? "bg-red-500/10" : "bg-accent text-on-accent"}`}>
          <div aria-hidden="true" className={`grid h-12 w-12 shrink-0 place-items-center rounded-full text-2xl font-bold ${failed ? "bg-red-500/15 text-red-600" : "bg-on-accent/15"}`}>
            {failed ? "✕" : awaitingTransfer ? "$" : pending ? "…" : "✓"}
          </div>
          <div className="min-w-0">
            <p className={`font-mono text-xs uppercase tracking-[0.14em] ${failed ? "text-muted" : "opacity-80"}`}>Pedido <span className="break-all font-bold">{orderId}</span></p>
            <h1 className="t-h2 mt-1">{title}</h1>
          </div>
        </div>
        <div className="px-5 py-4 text-sm text-muted md:px-7">
          {failed ? (
            <p>No se realizó ningún cobro. Puedes volver al carrito e intentarlo con otro medio de pago.</p>
          ) : (
            <p>
              Tu pedido fue recibido.
              {summary && !transfer && <> Te enviaremos la confirmación y el número de seguimiento a <strong className="text-fg">{summary.emailHint}</strong>.</>}
              {summary && transfer && <> También te enviamos estos datos a <strong className="text-fg">{summary.emailHint}</strong>.</>}
            </p>
          )}
        </div>
      </div>

      {!failed && <UseNotice className="mt-4" />}

      {awaitingTransfer && (
        <section className="mt-6 overflow-hidden rounded-card border-2 border-accent bg-surface" data-testid="transferencia" aria-labelledby="transferencia-titulo">
          {/* Monto destacado y plazo de reserva */}
          <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-accent/20 bg-[#e6f5fb] px-5 py-5 md:px-7">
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
            {summary.items.map((i) => (
              <li key={i.variantId} className="flex justify-between gap-4">
                <span className="min-w-0 break-words">{i.name} <span className="text-muted">× {i.qty}</span></span>
                <span className="shrink-0 tabular-nums">{formatCLP(i.unitPrice * i.qty)}</span>
              </li>
            ))}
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
        <p className="mt-4 rounded-lg bg-amber-400/10 p-3 text-sm text-amber-800">Modo de prueba: no se realizó ningún cobro.</p>
      )}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href={failed ? "/carrito" : "/productos"} className="btn-primary">{failed ? "Volver al carrito" : "Seguir comprando"}</Link>
        {orderId && !failed && <Link href={`/pedido?orden=${encodeURIComponent(orderId)}`} className="btn-ghost">Seguir mi pedido</Link>}
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense><Exito /></Suspense>;
}
