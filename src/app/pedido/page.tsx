"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { formatCLP } from "@/lib/products";
import { ReviewForm, type Reviewable } from "@/components/ReviewForm";
import { useCart } from "@/components/CartProvider";
import { trackingLink } from "@/lib/config";

type Tracking = {
  id: string;
  status: "pendiente" | "pagado" | "despachado" | "fallido" | "anulado" | "reembolsado";
  items: { variantId: string; name: string; qty: number; unitPrice: number }[];
  shipping: number;
  total: number;
  createdAt: string;
  verified: boolean;
  paidAt?: string | null;
  shippedAt?: string | null;
  tracking?: string | null;
  name?: string;
  destination?: string;
  reviewable?: Reviewable[];
};

const fecha = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString("es-CL", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : null;

function Seguimiento() {
  const params = useSearchParams();
  const { settings } = useCart();
  const [orden, setOrden] = useState(params.get("orden") ?? "");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [data, setData] = useState<Tracking | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function buscar(e?: React.FormEvent) {
    e?.preventDefault();
    if (!orden.trim()) return;
    setLoading(true);
    setError("");
    try {
      const url = `/api/orders/${encodeURIComponent(orden.trim())}`;
      // Sin correo solo responde en el navegador donde se hizo la compra.
      const r = email.trim()
        ? await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim() }), cache: "no-store" })
        : await fetch(url, { cache: "no-store" });
      if (!r.ok) {
        setData(null);
        setError(
          r.status === 429
            ? "Demasiados intentos. Espera un minuto e inténtalo de nuevo."
            : email.trim() || e
              ? "No encontramos un pedido con ese número y ese correo. Revisa el correo de confirmación."
              : "Escribe el correo con que compraste para ver tu pedido.",
        );
      } else {
        setData(await r.json());
      }
    } catch {
      setData(null);
      setError("No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (params.get("orden")) void buscar();
    // El enlace de los correos trae la dirección de correo: se quita de la barra para que no quede en el historial.
    if (params.get("email")) window.history.replaceState(null, "", `/pedido?orden=${encodeURIComponent(params.get("orden") ?? "")}${window.location.hash}`);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const closed = data?.status === "anulado" || data?.status === "reembolsado";
  const steps = data
    ? [
        { label: "Pedido recibido", done: true, when: fecha(data.createdAt) },
        { label: "Pago confirmado", done: data.status === "pagado" || data.status === "despachado", when: fecha(data.paidAt) },
        { label: "Despachado", done: data.status === "despachado", when: fecha(data.shippedAt) },
      ]
    : [];

  return (
    <div className="animate-fade mx-auto max-w-2xl px-4 py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-accent">Seguimiento</p>
      <h1 className="t-page mt-2">Seguir mi pedido</h1>
      <p className="mt-3 text-muted">
        Escribe el número de pedido y el correo con que compraste. Pedimos los dos para que nadie más pueda ver tu compra.
      </p>

      <form onSubmit={buscar} className="mt-8 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <label className="text-sm">Número de pedido
          <input value={orden} onChange={(e) => setOrden(e.target.value)} placeholder="Ej.: NPCL-M3K2A9" required className="field font-mono uppercase" />
        </label>
        <label className="text-sm">Correo de la compra
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required autoComplete="email" placeholder="tu@correo.cl" className="field" />
        </label>
        <button disabled={loading} className="btn-primary self-end">{loading ? "Buscando…" : "Buscar"}</button>
      </form>
      {error && <p role="alert" className="mt-4 rounded-card bg-red-500/10 p-3 text-sm text-red-800 dark:text-red-200">{error}</p>}

      {data && (
        <div className="mt-10 rounded-card border bg-surface p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="t-h2">Pedido {data.id}</h2>
            <span className={`rounded-btn px-3 py-1 text-xs font-semibold ${
              data.status === "fallido" ? "bg-red-500/15 text-red-800 dark:text-red-200" : closed ? "bg-tint/10 text-muted" : data.status === "pendiente" ? "bg-amber-400/15 text-amber-700 dark:text-amber-200" : "bg-accent/15 text-accent"
            }`}>
              {{ pendiente: "Pago pendiente", pagado: "Pagado, preparando envío", despachado: "Despachado", fallido: "Pago no completado", anulado: "Anulado", reembolsado: "Reembolsado" }[data.status]}
            </span>
          </div>
          {data.verified && data.name && <p className="mt-1 text-sm text-muted">Hola {data.name}. Destino: {data.destination}.</p>}

          {data.status !== "fallido" && !closed && (
            <ol className="mt-6 grid gap-3 sm:grid-cols-3">
              {steps.map((s, i) => (
                <li key={s.label} className={`rounded-card border p-4 ${s.done ? "border-accent/40 bg-accent/5" : "opacity-60"}`}>
                  <span className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${s.done ? "bg-accent text-on-accent" : "border"}`}>{s.done ? "✓" : i + 1}</span>
                  <p className="mt-3 font-semibold">{s.label}</p>
                  {s.when && data.verified && <p className="text-xs text-muted">{s.when}</p>}
                </li>
              ))}
            </ol>
          )}

          {data.status === "despachado" && (
            <div className="mt-6 rounded-card border bg-surface-2 p-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted">Número de seguimiento</p>
              {data.verified ? (
                <>
                  <p className="mt-1 font-mono text-lg">{data.tracking ?? "—"}</p>
                  {trackingLink(settings.trackingUrl, data.tracking) && (
                    <a href={trackingLink(settings.trackingUrl, data.tracking)!} target="_blank" rel="noreferrer" className="btn-primary mt-3 text-sm">Seguir mi envío →</a>
                  )}
                </>
              ) : (
                <p className="mt-1 text-sm text-muted">Agrega el correo con que compraste para ver el número de seguimiento.</p>
              )}
            </div>
          )}

          {data.status === "despachado" && (
            <section id="resenas" className="mt-6 scroll-mt-28 border-t-2 pt-5">
              <h3 className="font-display text-lg font-bold">Cuéntanos cómo te fue</h3>
              {data.verified && data.reviewable && data.reviewable.length > 0 ? (
                <>
                  <p className="mt-1 text-sm text-muted">Tu reseña ayuda a otros investigadores. La revisamos antes de publicarla.</p>
                  <div className="mt-4"><ReviewForm orden={data.id} email={email.trim()} items={data.reviewable} /></div>
                </>
              ) : (
                <p className="mt-1 text-sm text-muted">Agrega el correo con que compraste para dejar tu reseña.</p>
              )}
            </section>
          )}

          <ul className="mt-6 space-y-2 border-t-2 pt-4 text-sm">
            {data.items.map((i) => (
              <li key={i.variantId} className="flex justify-between gap-4"><span className="min-w-0 break-words">{i.name} × {i.qty}</span><span className="shrink-0">{formatCLP(i.unitPrice * i.qty)}</span></li>
            ))}
            <li className="flex justify-between text-muted"><span>Envío</span><span>{data.shipping ? formatCLP(data.shipping) : "Gratis"}</span></li>
            <li className="flex justify-between font-semibold"><span>Total</span><span>{formatCLP(data.total)}</span></li>
          </ul>
        </div>
      )}

      <p className="mt-10 text-sm text-muted">
        ¿Dudas con tu pedido? <Link href="/#faq" className="text-accent underline underline-offset-4 hover:no-underline">Revisa las preguntas frecuentes</Link> o escríbenos.
      </p>
    </div>
  );
}

export default function Page() {
  return <Suspense><Seguimiento /></Suspense>;
}
