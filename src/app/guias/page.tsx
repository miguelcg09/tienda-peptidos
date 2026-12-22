import Link from "next/link";
import { guides } from "@/lib/guides";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Guías",
  description: "Guías de laboratorio sobre péptidos: reconstitución, almacenamiento, agua bacteriostática, cómo leer un COA, BPC-157 vs TB-500 y cómo comprar.",
  alternates: { canonical: "/guias" },
};

const steps = [
  ["Elige tu producto", "Explora el catálogo por línea de investigación y revisa formato y presentaciones."],
  ["Agrega al carrito y completa tus datos", "No necesitas crear una cuenta. Pedimos nombre, RUT, contacto y una dirección de despacho."],
  ["Paga en pesos", "Por transferencia bancaria (te mostramos los datos al confirmar) o con tarjeta cuando esté disponible en el checkout. Si tienes un cupón, lo escribes ahí."],
  ["Recibe con seguimiento", "Despachamos con seguimiento a todo Chile y te avisamos por correo con el número cuando sale tu pedido."],
];

export default function Guias() {
  return (
    <div className="animate-fade mx-auto max-w-3xl px-4 py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-accent">Guías</p>
      <h1 className="t-page mt-2">Antes de comprar y al recibir</h1>
      <p className="mt-4 text-muted">Información práctica de manipulación, verificación y compra. Todos los productos son solo para investigación.</p>
      <p className="mt-3 text-sm"><Link href="/documentos" className="inline-block py-1 text-accent u-link">Ver fichas técnicas, certificados y publicaciones en la biblioteca</Link></p>

      <section id="guias" aria-labelledby="guias-h" className="mt-12 scroll-mt-28">
        <h2 id="guias-h" className="t-h2">Guías de laboratorio</h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {guides.map((g) => (
            <li key={g.slug}>
              <Link href={`/guias/${g.slug}`} className="group flex h-full flex-col rounded-card border bg-surface p-4 transition-colors hover:border-accent">
                <span className="font-mono text-xs uppercase tracking-[0.2em] text-accent">{g.kicker} · {g.minutes} min</span>
                <span className="mt-2 font-display text-lg font-semibold leading-snug group-hover:text-accent">{g.title}</span>
                <span className="mt-2 text-sm text-muted">{g.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="como-comprar" className="mt-14 scroll-mt-28">
        <h2 className="t-h2">Cómo comprar</h2>
        <ol className="mt-5 space-y-3">
          {steps.map(([t, d], i) => (
            <li key={t} className="flex gap-4 rounded-card border bg-surface p-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-btn bg-accent font-display font-medium text-on-accent">{i + 1}</span>
              <div><p className="font-semibold">{t}</p><p className="mt-1 text-sm text-muted">{d}</p></div>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm">
          <Link href="/productos" className="text-accent hover:underline">Ver productos →</Link> · <Link href="/envios" className="text-accent hover:underline">Envíos y devoluciones →</Link>
        </p>
      </section>

      <p className="mt-14 rounded-card border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-800 dark:text-amber-200">
        <strong>Solo para uso en investigación.</strong> Esta información es técnica y de manipulación de laboratorio; no describe usos, dosis ni efectos en personas.
      </p>
    </div>
  );
}
