"use client";

import Link from "next/link";
import { findWater, formatCLP } from "@/lib/products";
import { useCart } from "./CartProvider";
import { ProductImage } from "./ProductImage";

// Aviso "Indispensable": el péptido viene liofilizado y sin agua bacteriostática no se puede reconstituir.
// En la ficha aparece siempre (salvo en los insumos); en el carrito, solo si hay péptidos y todavía no hay agua.
export function WaterUpsell({ where }: { where: "ficha" | "carrito" }) {
  const { catalog, lines, find, add } = useCart();
  const water = findWater(catalog);
  if (!water) return null;
  const inCart = lines.some((l) => find(l.variantId)?.product.slug === water.product.slug);
  const hasPeptides = lines.some((l) => {
    const p = find(l.variantId)?.product;
    return p && p.category !== "insumos";
  });
  if (where === "carrito" && (!hasPeptides || inCart)) return null;

  const action = inCart ? (
          <span className="shrink-0 text-xs font-semibold text-accent">✓ En tu carrito</span>
        ) : (
          <button type="button" onClick={() => add(water.variant.id)} className={`btn-primary shrink-0 !min-h-10 !px-3 text-sm ${where === "ficha" ? "w-full" : ""}`} aria-label={`${where === "ficha" ? "Agregar también ·" : "+"} ${formatCLP(water.variant.price)}: ${water.product.name} ${water.variant.label}`}>
            {where === "ficha" ? `Agregar también · ${formatCLP(water.variant.price)}` : `+ ${formatCLP(water.variant.price)}`}
          </button>
        );

  return (
    <div className="rounded-card border-2 border-accent bg-menta p-3" data-testid="agua-indispensable">
      <div className="flex items-center gap-3">
        <div className="grid h-14 w-11 shrink-0 place-items-center rounded-btn bg-surface p-1">
          <ProductImage product={water.product} variant={water.variant} className="h-full w-full" />
        </div>
        <div className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">
          <p className="font-mono text-[0.7rem] font-bold uppercase tracking-[0.14em] text-accent">Indispensable</p>
          <p className="font-semibold leading-snug">
            <Link href={`/productos/${water.product.slug}`} className="hover:underline">{water.product.name} {water.variant.label}</Link>
          </p>
          <p className="text-xs leading-snug text-muted">Sin ella no se puede reconstituir el péptido liofilizado.</p>
        </div>
        {where === "carrito" && action}
      </div>
      {where === "ficha" && <div className="mt-3">{action}</div>}
    </div>
  );
}
