"use client";

import { useMemo, useState } from "react";
import { useStore } from "./CartProvider";

const num = (s: string) => {
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};
const fmt = (n: number, max = 3) => (Number.isFinite(n) ? n.toLocaleString("es-CL", { maximumFractionDigits: max }) : "—");
const mgOf = (label: string) => {
  const m = label.replace(",", ".").match(/([\d.]+)\s*mg/i);
  return m ? Number(m[1]) : NaN;
};

type Unit = "mcg" | "mg";

// Calculadora didáctica de laboratorio en tres pasos: vial → diluyente → cantidad a medir.
// concentración = mg ÷ mL · volumen = cantidad ÷ concentración. Muestra el vial y una escala graduada dibujados.
export function Calculadora() {
  const { catalog } = useStore();
  // Viales del catálogo con mg en la presentación (sin insumos como el agua).
  const vials = useMemo(
    () =>
      catalog
        .filter((p) => p.category !== "insumos")
        .flatMap((p) => p.variants.map((v) => ({ key: `${p.slug}:${v.id}`, name: `${p.name} ${v.label}`, mg: mgOf(v.label) })))
        .filter((v) => v.mg > 0),
    [catalog],
  );

  const [pick, setPick] = useState("otro");
  const [vial, setVial] = useState("5");
  const [diluent, setDiluent] = useState("2");
  const [amount, setAmount] = useState("250");
  const [unit, setUnit] = useState<Unit>("mcg");

  const choose = (key: string) => {
    setPick(key);
    const v = vials.find((x) => x.key === key);
    if (v) setVial(String(v.mg));
  };

  const mg = num(vial);
  const ml = num(diluent);
  const qty = num(amount);
  const qtyMg = unit === "mg" ? qty : qty / 1000;
  const valid = mg > 0 && ml > 0;
  const mgPerMl = valid ? mg / ml : NaN;
  const volMl = valid && qtyMg > 0 ? qtyMg / mgPerMl : NaN;
  const aliquots = valid && qtyMg > 0 ? mg / qtyMg : NaN;
  const tooMuch = Number.isFinite(volMl) && volMl > ml;
  const scaleMax = Number.isFinite(volMl) && volMl > 1 ? (volMl > 3 ? 5 : 3) : 1;

  const chip = (on: boolean, label: string, onClick: () => void) => (
    <button key={label} type="button" onClick={onClick} aria-pressed={on} className={`rounded-btn border px-3 py-1.5 text-sm transition ${on ? "border-accent bg-accent text-on-accent" : "bg-surface hover:border-accent"}`}>
      {label}
    </button>
  );
  const step = (n: number, title: string, hint: string, children: React.ReactNode) => (
    <section className="rounded-card border-2 bg-surface p-5" aria-labelledby={`paso-${n}`}>
      <div className="flex items-start gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent font-mono text-sm font-bold text-on-accent" aria-hidden>{n}</span>
        <div className="min-w-0">
          <h2 id={`paso-${n}`} className="font-semibold">{title}</h2>
          <p className="text-sm text-muted">{hint}</p>
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        {step(1, "¿Qué vial tienes?", "Elige uno de la tienda o escribe los miligramos que dice la etiqueta.",
          <>
            <label className="block text-sm">Vial
              <select value={pick} onChange={(e) => choose(e.target.value)} className="field" data-testid="producto">
                <option value="otro" className="bg-surface">Otro (escribo los mg)</option>
                {vials.map((v) => <option key={v.key} value={v.key} className="bg-surface">{v.name}</option>)}
              </select>
            </label>
            <label className="mt-3 block text-sm">Contenido del vial (mg)
              <input value={vial} onChange={(e) => { setVial(e.target.value); setPick("otro"); }} inputMode="decimal" className="field" data-testid="vial" />
            </label>
          </>)}

        {step(2, "¿Cuánta agua bacteriostática le agregas?", "Más agua = solución más diluida (cada mL trae menos péptido).",
          <>
            <div className="flex flex-wrap gap-2">{["1", "2", "3", "5"].map((o) => chip(diluent === o, `${o} mL`, () => setDiluent(o)))}</div>
            <label className="mt-3 block text-sm">Otro volumen (mL)
              <input value={diluent} onChange={(e) => setDiluent(e.target.value)} inputMode="decimal" className="field" data-testid="diluyente" />
            </label>
          </>)}

        {step(3, "¿Cuánto necesitas medir para tu ensayo?", "Escribe la cantidad y elige si está en microgramos o miligramos (1 mg = 1.000 mcg).",
          <div className="flex gap-2">
            <label className="min-w-0 flex-1 text-sm">Cantidad
              <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" className="field" data-testid="cantidad" />
            </label>
            <fieldset className="shrink-0 self-end">
              <legend className="sr-only">Unidad</legend>
              <div className="flex gap-1">{(["mcg", "mg"] as const).map((u) => chip(unit === u, u, () => setUnit(u)))}</div>
            </fieldset>
          </div>)}
      </div>

      <div className="space-y-4 lg:sticky lg:top-24 lg:self-start" aria-live="polite">
        <section className="rounded-card border-2 bg-surface-2 p-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">Resultado</p>
          <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5">
            <VialDrawing ml={ml} />
            <div className="min-w-0">
              <p className="text-sm text-muted">Tu vial queda en</p>
              <p className="font-display text-4xl font-bold leading-tight" data-testid="concentracion">{fmt(mgPerMl)} <span className="text-base font-medium text-muted">mg/mL</span></p>
              <p className="text-sm text-muted">= {fmt(mgPerMl * 1000, 0)} mcg en cada mL</p>
              <p className="mt-2 rounded-btn bg-surface px-2 py-1 font-mono text-xs">{fmt(mg)} mg ÷ {fmt(ml)} mL = {fmt(mgPerMl)} mg/mL</p>
            </div>
          </div>

          <div className="mt-5 border-t-2 pt-4">
            <p className="text-sm text-muted">Para {fmt(qty)} {unit} mide</p>
            <p className="font-display text-3xl font-bold" data-testid="volumen">{fmt(volMl)} <span className="text-base font-medium text-muted">mL</span> <span className="text-base font-medium text-muted">({fmt(volMl * 1000, 1)} µL)</span></p>
            <p className="mt-1 rounded-btn bg-surface px-2 py-1 font-mono text-xs">{fmt(qtyMg)} mg ÷ {fmt(mgPerMl)} mg/mL = {fmt(volMl)} mL</p>
            <Scale value={volMl} max={scaleMax} />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 border-t-2 pt-4 text-sm">
            <div>
              <p className="text-muted">Mediciones por vial</p>
              <p className="font-display text-2xl font-bold" data-testid="alicuotas">{fmt(Math.floor(aliquots), 0)}</p>
            </div>
            <div>
              <p className="text-muted">Volumen total</p>
              <p className="font-display text-2xl font-bold">{fmt(ml)} mL</p>
            </div>
          </div>
          {!valid && <p className="mt-3 text-sm text-red-800 dark:text-red-200">Escribe números mayores a cero en el vial y en el agua.</p>}
          {tooMuch && <p className="mt-3 text-sm text-red-800 dark:text-red-200">Pides más de lo que tiene el vial: revisa la cantidad o la unidad (mcg o mg).</p>}
        </section>

        <section className="rounded-card border-2 bg-surface p-5 text-sm">
          <h2 className="font-semibold">Cómo se calcula</h2>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-muted">
            <li><strong className="text-fg">Concentración</strong> = mg del vial ÷ mL de agua. Ej.: 10 mg en 2 mL = 5 mg/mL.</li>
            <li><strong className="text-fg">Volumen a medir</strong> = cantidad que necesitas ÷ concentración. Ej.: 1 mg ÷ 5 mg/mL = 0,2 mL.</li>
            <li>Si la cantidad está en mcg, divídela por 1.000 para pasarla a mg. 1 mL = 1.000 µL.</li>
          </ol>
        </section>
      </div>

      <p className="text-xs text-muted lg:col-span-2">
        Cálculo de laboratorio para preparar soluciones. No constituye indicación de uso ni de dosis en personas. Todos los productos son solo para investigación.
      </p>
    </div>
  );
}

// Vial dibujado con el nivel de líquido según los mL (hasta 5 mL).
function VialDrawing({ ml }: { ml: number }) {
  const level = Number.isFinite(ml) && ml > 0 ? Math.min(1, ml / 5) : 0;
  const top = 34, bottom = 118, h = (bottom - top) * level;
  return (
    <svg width="72" height="128" viewBox="0 0 72 128" aria-hidden className="text-fg">
      <rect x="22" y="4" width="28" height="12" rx="2" className="fill-accent" />
      <rect x="26" y="16" width="20" height="10" fill="currentColor" opacity="0.25" />
      <rect x="12" y={bottom - h} width="48" height={h} rx="0" className="fill-[var(--signal,#2bb3d9)]" opacity="0.55" />
      <path d="M26 26 h20 v4 q14 2 14 10 v74 a6 6 0 0 1 -6 6 h-36 a6 6 0 0 1 -6 -6 v-74 q0 -8 14 -10 z" fill="none" stroke="currentColor" strokeWidth="2.5" />
      {[1, 2, 3, 4].map((i) => <line key={i} x1="12" x2="20" y1={bottom - ((bottom - top) * i) / 5} y2={bottom - ((bottom - top) * i) / 5} stroke="currentColor" strokeWidth="1.5" opacity="0.5" />)}
    </svg>
  );
}

// Escala graduada horizontal con la marca del volumen a medir. La de 1 mL tiene 100 marcas (cada una = 0,01 mL),
// como la jeringa graduada de 1 mL; las de 3 y 5 mL, una marca cada 0,1 mL.
function Scale({ value, max }: { value: number; max: number }) {
  const ticks = max === 1 ? 100 : max * 10;
  const major = max === 1 ? 10 : 5;
  const pct = Number.isFinite(value) && value > 0 ? Math.min(1, value / max) : 0;
  const mark = max === 1 && Number.isFinite(value) ? Math.round(value * 100 * 10) / 10 : NaN;
  return (
    <div className="mt-4" data-testid="escala">
      {max === 1 && Number.isFinite(mark) && mark > 0 && (
        <p className="mb-2 text-sm">En una jeringa de 1 mL (100 marcas), llena hasta la <strong className="font-display text-lg" data-testid="marca">marca {fmt(mark, 1)}</strong></p>
      )}
      <div className="relative h-10 rounded-btn border-2 bg-surface">
        <div className="absolute inset-y-0 left-0 rounded-l-[inherit] bg-[var(--signal,#2bb3d9)]/50" style={{ width: `${pct * 100}%` }} />
        {Array.from({ length: ticks - 1 }, (_, i) => (
          <span key={i} className={`absolute bottom-0 w-px bg-current ${(i + 1) % major === 0 ? "h-4 opacity-70" : "h-2 opacity-35"}`} style={{ left: `${((i + 1) / ticks) * 100}%` }} />
        ))}
        {pct > 0 && <span className="absolute -top-1 bottom-[-4px] w-0.5 bg-accent" style={{ left: `calc(${pct * 100}% - 1px)` }} />}
      </div>
      <div className="mt-1 flex justify-between font-mono text-[11px] text-muted">
        {max === 1
          ? ["0", "20", "40", "60", "80", "100"].map((t) => <span key={t}>{t}</span>)
          : <><span>0</span><span>{fmt(max / 2)}</span><span>{max} mL</span></>}
      </div>
      <p className="mt-1 text-xs text-muted">
        {max === 1 ? "Cada marca = 0,01 mL · 100 marcas = 1 mL." : `Más de 1 mL: usa una jeringa o pipeta de ${max} mL, cada marca = 0,1 mL.`}
      </p>
    </div>
  );
}
