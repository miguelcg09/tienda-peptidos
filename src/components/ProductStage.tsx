"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { categoryHref, categoryMeta, formatCLP, pricePerMg, type Product } from "@/lib/products";
import type { Settings } from "@/lib/config";
import { useCart } from "./CartProvider";
import { CatName, useT } from "./T";
import { CategoryIcon, Icon } from "./Icon";
import { fichaPdf } from "@/lib/fichas";
import { WaterUpsell } from "./WaterUpsell";
import { ProductImage } from "./ProductImage";
import { Newsletter } from "./Newsletter";
import { Stars } from "./Stars";

type IndexItem = { id: string; label: string };

// Zona superior de la ficha: portada con el producto, columna de contenido (children),
// índice lateral y tarjeta de compra fija al hacer scroll. La presentación elegida se comparte entre todo.
export function ProductStage({
  product,
  settings,
  index,
  showCertificates = false,
  children,
}: {
  product: Product;
  settings: Settings;
  index: IndexItem[];
  showCertificates?: boolean;
  children: ReactNode;
}) {
  const { add, lines, settings: store } = useCart();
  const { payments } = store;
  const [variantId, setVariantId] = useState(product.variants.find((v) => v.stock !== 0)?.id ?? product.variants[0]?.id ?? "");
  const [qty, setQty] = useState(1);
  const [cardVisible, setCardVisible] = useState(true);
  const cardRef = useRef<HTMLDivElement>(null);

  // En celular, cuando la tarjeta de compra sale de pantalla aparece un botón flotante.
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setCardVisible(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const t = useT();
  const variant = product.variants.find((v) => v.id === variantId) ?? product.variants[0];
  if (!variant) return <p className="text-muted">Sin presentaciones disponibles.</p>;
  const unpriced = variant.price <= 0;
  const soldOut = variant.stock === 0;
  const cantBuy = soldOut || unpriced;
  // Agotado en todas las presentaciones: la ficha completa se ve apagada y con sello
  const allOut = product.variants.every((v) => v.stock === 0);
  const max = variant.stock == null ? 99 : Math.min(99, variant.stock);
  const inCart = lines.find((l) => l.variantId === variant.id)?.qty ?? 0;
  const discount = variant.compareAt && variant.compareAt > variant.price ? variant.compareAt - variant.price : 0;
  const pct = discount ? Math.round((discount / variant.compareAt!) * 100) : 0;
  const payLine =
    payments.card && payments.transfer ? "Pago con tarjeta, Webpay o transferencia"
    : payments.card ? "Pago seguro con tarjeta o Webpay"
    : payments.transfer ? "Pago por transferencia bancaria"
    : "Pedidos por WhatsApp o correo";
  const stockLine = soldOut
    ? "Sin stock por ahora"
    : variant.stock == null || variant.stock > 20
      ? "En stock · Más de 20 unidades"
      : variant.stock === 1
        ? "En stock · Queda 1 unidad"
        : `En stock · Quedan ${variant.stock} unidades`;

  return (
    <>
      {/* Portada: marco blanco con el tono claro del color del producto, texto a la izquierda y vial a la derecha */}
      <section style={{ "--cat": categoryMeta[product.category].color } as CSSProperties} className={`relative overflow-hidden rounded-card border-2 border-b-4 border-b-[var(--cat)] ${allOut ? "border-dashed bg-surface-2" : "bg-surface"}`}>
        <div>
        <div className="relative grid gap-6 p-6 md:grid-cols-[minmax(0,1fr)_10rem] md:gap-8 md:px-12 md:py-9 lg:grid-cols-[1.1fr_1fr]">
          <div className="flex min-w-0 flex-col justify-center">
            <p className="font-mono text-[0.78rem] font-medium uppercase tracking-[0.12em] text-muted"><Link href={categoryHref(product.category)} className="inline-flex items-center gap-2 hover:text-accent hover:underline"><span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[color-mix(in_oklab,var(--cat)_30%,white)] text-fg"><CategoryIcon c={product.category} size={16} /></span><CatName c={product.category} /></Link></p>
            <h1 className="t-label mt-4 break-words text-[clamp(2.2rem,10vw,3rem)] tracking-[-0.05em] md:text-[clamp(2.75rem,5.4vw,4.75rem)]">{product.name}</h1>
            <p className="mt-5 max-w-md text-lg text-muted">{product.short}</p>
            <ul className="mt-6 flex flex-wrap gap-2 text-xs font-medium">
              <li className={`chip !py-1.5 border ${soldOut ? "text-muted" : ""}`}><span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${soldOut ? "bg-muted" : "bg-ok"}`} />{stockLine}</li>
              {showCertificates && <li className="chip !py-1.5 border">Pureza {product.purity.replace(" (HPLC)", "")}</li>}
              {showCertificates && <li className="chip !py-1.5 border">COA por lote</li>}
              {product.rating && (
                <li>
                  <a href="#resenas" className="flex items-center gap-1.5 chip !py-1.5 border transition-opacity hover:opacity-70">
                    <Stars value={product.rating.avg} className="text-sm" />
                    {product.rating.avg.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} · {product.rating.count} {product.rating.count === 1 ? "reseña" : "reseñas"}
                  </a>
                </li>
              )}
              {product.cas && <li className="chip !py-1.5 border">CAS {product.cas}</li>}
            </ul>
          </div>
          <div className={`frame-ticks relative grid min-h-[240px] min-w-0 place-items-center rounded-card border bg-bg py-6 md:min-h-0 ${allOut ? "[&_img]:opacity-40 [&_img]:grayscale [&_svg]:opacity-40 [&_svg]:grayscale" : ""}`}>
            {allOut && (
              <span className="absolute inset-0 z-10 grid place-items-center">
                <span className="-rotate-6 border-2 border-fg bg-surface px-5 py-2 font-mono text-xl font-bold uppercase tracking-[0.2em] text-fg shadow-sm">Agotado</span>
              </span>
            )}
            <ProductImage product={product} variant={variant} className="animate-float relative h-56 w-auto max-w-full md:h-[16.5rem]" />
          </div>
        </div>
        </div>
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[150px_minmax(0,1fr)_360px]">
        <SectionIndex items={index} />
        <div className="min-w-0">{children}</div>

        {/* Tarjeta de compra: fija mientras se lee el contenido */}
        <aside className="order-first lg:order-none">
          <div ref={cardRef} className="rounded-card border bg-surface p-5 lg:sticky lg:top-32">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Presentación</p>
            <div className="mt-2 divide-y-2 rounded-card border">
              {product.variants.map((v) => {
                const on = v.id === variant.id;
                return (
                  <button
                    key={v.id}
                    onClick={() => { setVariantId(v.id); setQty(1); }}
                    aria-pressed={on}
                    className={`flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition first:rounded-t-card last:rounded-b-card ${
                      on ? "bg-accent/10" : "hover:bg-surface-2"
                    } ${v.stock === 0 ? "text-muted" : ""}`}
                  >
                    <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${on ? "border-accent bg-accent text-on-accent" : ""}`}>
                      {on && <span className="h-1.5 w-1.5 rounded-full bg-on-accent" />}
                    </span>
                    <span className="min-w-0 grow font-medium [overflow-wrap:anywhere]">{v.label}</span>
                    {v.stock === 0 ? (
                      <span className="shrink-0 text-xs text-muted">Sin stock</span>
                    ) : (
                      <span className="shrink-0 text-right">
                        <span className="block font-semibold">{v.price > 0 ? formatCLP(v.price) : "Por confirmar"}</span>
                        {pricePerMg(v) && <span className="block text-[0.8125rem] text-muted">{formatCLP(pricePerMg(v)!)} por mg</span>}
                        {v.compareAt && v.compareAt > v.price && <span className="block text-[0.8125rem] text-muted line-through">{formatCLP(v.compareAt)}</span>}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
              <div>
                <p key={variant.id} className={`animate-fade font-display font-bold ${unpriced ? "text-2xl" : "text-4xl"}`}>{unpriced ? "Precio por confirmar" : formatCLP(variant.price)}</p>
                {!unpriced && <p className="text-xs text-muted">IVA incluido{pricePerMg(variant) ? ` · ${formatCLP(pricePerMg(variant)!)} por mg` : ""}</p>}
              </div>
              {discount > 0 && (
                <span className="whitespace-nowrap rounded-btn bg-menta px-2.5 py-1 text-xs font-semibold text-accent">-{pct}% · Ahorras {formatCLP(discount)}</span>
              )}
            </div>

            <div className="mt-4 flex gap-2">
              <div className="flex items-center rounded-btn border">
                <button onClick={() => setQty(Math.max(1, qty - 1))} className="px-3 py-2 text-muted hover:text-fg" aria-label="Menos">−</button>
                <span className="w-6 text-center text-sm">{qty}</span>
                <button onClick={() => setQty(Math.min(max, qty + 1))} className="px-3 py-2 text-muted hover:text-fg" aria-label="Más">+</button>
              </div>
              <button disabled={cantBuy} onClick={() => add(variant.id, qty)} className="btn-primary flex-1">
                {soldOut ? "Agotado" : unpriced ? "Precio por confirmar" : inCart > 0 ? `En carrito · ${inCart}` : "Agregar al carrito"}
              </button>
            </div>

            {fichaPdf(product.slug) && (
              <a href={fichaPdf(product.slug)!} download className="btn-ghost mt-3 w-full gap-2 text-sm" data-testid="ficha-pdf">
                <Icon name="download" size={18} />
                Ficha técnica (PDF)
              </a>
            )}

            {soldOut && (
              <div className="mt-4 rounded-card border bg-surface-2 p-3 text-sm">
                <p className="font-medium">¿Te avisamos cuando vuelva?</p>
                <div className="mt-2"><Newsletter source="stock" product={product.slug} cta="Avísame" done="Listo: te escribimos cuando vuelva a estar disponible." compact /></div>
              </div>
            )}

            {product.category !== "insumos" && <div className="mt-4"><WaterUpsell where="ficha" /></div>}

            {/* Garantías junto al botón: despacho, envío gratis, pago y retracto (textos editables en el panel) */}
            <ul className="mt-5 space-y-2 rounded-card border-2 bg-bg p-4 text-sm" data-testid="garantias">
              {[
                settings.shippingNote,
                `Envío gratis sobre ${formatCLP(settings.freeShippingFrom)}`,
                showCertificates ? "Certificado de análisis del lote incluido" : "",
                payLine,
                t("compra.retracto"),
              ].filter((x) => x && x.trim()).map((x) => (
                <li key={x} className="flex gap-2"><span aria-hidden="true" className="font-bold text-ok">✓</span><span>{x}</span></li>
              ))}
            </ul>
            {product.coaUrl && (
              <a href={product.coaUrl} target="_blank" rel="noreferrer" className="btn-ghost mt-4 w-full text-sm">Ver certificado del lote</a>
            )}
          </div>
        </aside>
      </div>

      {/* Botón flotante en celular cuando la tarjeta de compra no está a la vista */}
      {!cardVisible && !cantBuy && (
        <button
          onClick={() => add(variant.id, qty)}
          className="btn-primary animate-fade fixed bottom-5 right-4 z-40 shadow-lg lg:hidden"
        >
          {inCart > 0 ? `En carrito · ${inCart}` : `Agregar · ${formatCLP(variant.price)}`}
        </button>
      )}
    </>
  );
}

// Índice lateral con resaltado de la sección visible.
function SectionIndex({ items }: { items: IndexItem[] }) {
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-30% 0px -55% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);
  return (
    <nav aria-label="Índice de la ficha" className="hidden xl:block">
      <ol className="sticky top-32 space-y-1 text-sm">
        {items.map((it, i) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              className={`flex items-baseline gap-2 rounded-btn px-2 py-1.5 transition ${active === it.id ? "bg-accent/10 text-accent" : "text-muted hover:text-fg"}`}
            >
              <span className="font-mono text-[0.8125rem]">{String(i + 1).padStart(2, "0")}</span>
              {it.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
