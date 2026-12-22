"use client";

import { formatCLP, pricePerMg, type Variant } from "@/lib/products";

// Selector de presentación y bloque de precio de la tarjeta de compra.
// Regla común: el precio va solo en su línea y el descuento debajo, nunca al lado (así no se aprietan).
type Props = {
  variants: Variant[];
  variant: Variant;
  onPick: (id: string) => void;
};

const offOf = (v: Variant) => (v.compareAt && v.compareAt > v.price && v.price > 0 ? v.compareAt - v.price : 0);
const pctOf = (v: Variant) => (offOf(v) ? Math.round((offOf(v) / v.compareAt!) * 100) : 0);

export function BuyBox({ variants, variant, onPick }: Props) {
  const multi = variants.length > 1;
  return (
    <>
      <div className="flex items-baseline justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Presentación</p>
        {multi && <p className="text-xs text-muted">{variants.length} opciones</p>}
      </div>
      <Tiles variants={variants} variant={variant} onPick={onPick} />
      <PriceBlock variant={variant} />
    </>
  );
}

type PickProps = Props;

// Mosaico: una baldosa por presentación, con los mg grandes y el precio abajo.
function Tiles({ variants, variant, onPick }: PickProps) {
  return (
    <div role="radiogroup" aria-label="Presentación" className={`mt-3 grid gap-2 ${variants.length === 1 ? "grid-cols-1" : variants.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
      {variants.map((v) => {
        const on = v.id === variant.id;
        const out = v.stock === 0;
        return (
          <button
            key={v.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onPick(v.id)}
            className={`flex min-w-0 flex-col items-start rounded-[0.75rem] border px-3 py-3 text-left transition ${
              on ? "border-accent bg-menta shadow-[0_0_0_1px_var(--color-accent)]" : "bg-surface hover:border-fg/30"
            } ${out ? "opacity-55" : ""}`}
          >
            <span className="whitespace-nowrap font-display text-lg font-bold tracking-[-0.02em]">{v.label}</span>
            <span className="mt-0.5 whitespace-nowrap text-sm font-semibold">{out ? "Sin stock" : v.price > 0 ? formatCLP(v.price) : "Por confirmar"}</span>
            {pctOf(v) > 0 && !out && <span className="mt-1.5 rounded-full bg-accent-2 px-1.5 py-0.5 text-[0.6875rem] font-bold leading-none text-white">-{pctOf(v)}%</span>}
          </button>
        );
      })}
    </div>
  );
}

// Precio grande solo en su línea; debajo, precio anterior y ahorro; y al final IVA y precio por mg.
function PriceBlock({ variant }: { variant: Variant }) {
  const unpriced = variant.price <= 0;
  const off = offOf(variant);
  return (
    <div key={variant.id} className="animate-fade mt-5">
      {off > 0 && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="text-muted line-through">{formatCLP(variant.compareAt!)}</span>
          <span className="rounded-full bg-accent-2 px-2 py-0.5 text-xs font-bold text-white">-{pctOf(variant)}%</span>
          <span className="font-semibold text-accent">Ahorras {formatCLP(off)}</span>
        </p>
      )}
      <p className={`font-display font-bold leading-tight tracking-[-0.03em] ${unpriced ? "text-2xl" : "text-[2.5rem]"}`}>{unpriced ? "Precio por confirmar" : formatCLP(variant.price)}</p>
      {!unpriced && <p className="text-xs text-muted">IVA incluido{pricePerMg(variant) ? ` · ${formatCLP(pricePerMg(variant)!)} por mg` : ""}</p>}
    </div>
  );
}
