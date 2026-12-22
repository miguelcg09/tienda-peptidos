import Link from "next/link";
import { requirePage } from "@/lib/admin";
import { getSettings } from "@/lib/settings";
import { listInventory, listMovements, movementLabel, type InventoryRow } from "@/lib/inventory";
import { stamp } from "@/lib/period";
import { adjustStockAction, saveStockAlert } from "../actions";

export const dynamic = "force-dynamic";

const PAGE = 50;
const ERRORS: Record<string, string> = {
  operacion: "Elige qué quieres hacer con el stock.",
  motivo: "Escribe el motivo del ajuste (al menos 3 letras).",
  cantidad: "Escribe una cantidad válida, en unidades enteras.",
  insuficiente: "No se guardó: el stock no puede quedar bajo cero.",
  "sin-stock": "Esa presentación no controla stock. Usa «Fijar en» para empezar a controlarla.",
  igual: "Esa presentación ya tenía ese stock.",
  "no-existe": "Esa presentación ya no existe.",
};

function state(r: InventoryRow, min: number) {
  if (r.stock == null) return { text: "Sin control", tone: "bg-tint/10 text-muted" };
  if (r.stock === 0) return { text: "Agotado", tone: "bg-red-100 text-red-800" };
  if (r.stock <= min) return { text: "Stock bajo", tone: "bg-amber-100 text-amber-900" };
  return { text: "Disponible", tone: "bg-accent/10 text-accent" };
}

export default async function Inventario({ searchParams }: { searchParams: Promise<{ guardado?: string; error?: string; v?: string; p?: string }> }) {
  await requirePage();
  const { guardado, error, v, p } = await searchParams;
  const page = Math.max(1, Math.floor(Number(p)) || 1);
  const [{ stockMinimo }, rows, moves] = await Promise.all([getSettings(), listInventory(), listMovements({ variantId: v, limit: PAGE, offset: (page - 1) * PAGE })]);
  const visible = rows.filter((r) => r.visible);
  const out = visible.filter((r) => r.stock === 0).length;
  const low = visible.filter((r) => r.stock != null && r.stock > 0 && r.stock <= stockMinimo).length;
  const pages = Math.max(1, Math.ceil(moves.total / PAGE));
  const link = (n: number) => `/admin/inventario?${new URLSearchParams({ ...(v ? { v } : {}), p: String(n) })}#movimientos`;
  const chosen = v ? rows.find((r) => r.variantId === v) : undefined;

  return (
    <div>
      <h1 className="font-display text-3xl font-bold">Inventario</h1>
      <p className="mt-1 text-sm text-muted">Las ventas descuentan solas. Aquí registras lo que llega, lo que sale y las correcciones.</p>
      {guardado && <p role="status" className="mt-4 rounded-btn bg-accent/10 p-3 text-sm text-accent">{guardado === "alerta" ? "Alerta guardada." : `Stock actualizado. ${guardado}`}</p>}
      {error && <p role="alert" className="mt-4 rounded-btn bg-red-500/10 p-3 text-sm text-red-800 dark:text-red-200">{ERRORS[error] ?? "No se pudo guardar el ajuste."}</p>}

      <div className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-3 rounded-card border bg-surface px-5 py-4 text-sm">
        <p><strong className="text-lg tabular-nums">{out}</strong> {out === 1 ? "agotada" : "agotadas"}</p>
        <p><strong className="text-lg tabular-nums">{low}</strong> con stock bajo</p>
        <form action={saveStockAlert} className="ml-auto flex items-end gap-2">
          <label className="text-xs text-muted">Avisar con este stock o menos<input name="stockMinimo" type="number" min={0} max={9999} required defaultValue={stockMinimo} className="field block w-28" /></label>
          <button className="btn-ghost text-sm">Guardar</button>
        </form>
      </div>

      <ul className="mt-6 space-y-3">
        {rows.map((r) => {
          const s = state(r, stockMinimo);
          return (
            <li key={r.variantId} className="rounded-card border bg-surface p-4">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                <div className="min-w-0 grow basis-48">
                  <p className="font-semibold [overflow-wrap:anywhere]">{r.name} {r.label}{!r.visible && <span className="ml-2 text-xs font-normal text-muted">(oculto)</span>}</p>
                  <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.tone}`}>{s.text}</span>
                </div>
                <dl className="flex gap-6 text-center tabular-nums">
                  <div><dt className="text-xs text-muted">Disponible</dt><dd className="text-lg font-bold">{r.stock ?? "—"}</dd></div>
                  <div><dt className="text-xs text-muted">Reservado</dt><dd className="text-lg">{r.reserved}</dd></div>
                  <div><dt className="text-xs text-muted">Vendido</dt><dd className="text-lg">{r.sold}</dd></div>
                </dl>
                <Link href={`/admin/inventario?${new URLSearchParams({ v: r.variantId })}#movimientos`} className="inline-flex min-h-10 items-center text-sm text-accent hover:underline" aria-label={`Ver movimientos de ${r.name} ${r.label}`}>Movimientos</Link>
              </div>
              <details className="mt-2">
                <summary className="inline-flex min-h-10 cursor-pointer items-center text-sm font-semibold text-accent">Ajustar stock</summary>
                <form action={adjustStockAction} className="mt-2 grid gap-3 sm:grid-cols-[14rem_7rem_minmax(0,1fr)_auto] sm:items-end">
                  <input type="hidden" name="variantId" value={r.variantId} />
                  <label className="text-xs text-muted">Qué pasó
                    <select name="op" defaultValue={r.stock == null ? "conteo" : "entrada"} className="field">
                      {r.stock != null && <option value="entrada">Llegaron (sumar)</option>}
                      {r.stock != null && <option value="salida">Salieron (restar)</option>}
                      <option value="conteo">Fijar en (conteo)</option>
                      {r.stock != null && <option value="sin-control">Dejar de controlar</option>}
                    </select>
                  </label>
                  <label className="text-xs text-muted">Unidades<input name="qty" type="number" min={0} max={999999} step={1} inputMode="numeric" className="field" /></label>
                  <label className="text-xs text-muted">Motivo (obligatorio)<input name="reason" required minLength={3} maxLength={200} placeholder="Compra a proveedor, vial roto, conteo…" className="field" /></label>
                  <button className="btn-primary text-sm">Guardar</button>
                </form>
              </details>
            </li>
          );
        })}
      </ul>

      <section id="movimientos" className="mt-10 scroll-mt-28" aria-labelledby="h-mov">
        <h2 id="h-mov" className="font-display text-xl font-bold">Movimientos{chosen && ` de ${chosen.name} ${chosen.label}`}</h2>
        <p className="mt-1 text-sm text-muted">
          {moves.total === 0 ? "Todavía no hay movimientos. El historial parte desde que se activó esta sección." : `${moves.total.toLocaleString("es-CL")} ${moves.total === 1 ? "movimiento" : "movimientos"}, del más reciente al más antiguo. No se pueden editar ni borrar.`}
          {v && <> <Link href="/admin/inventario#movimientos" className="text-accent hover:underline">Ver todos</Link></>}
        </p>
        {moves.rows.length > 0 && (
          <div className="mt-4 overflow-x-auto rounded-card border bg-surface" tabIndex={0} role="region" aria-labelledby="h-mov">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead className="text-xs text-muted"><tr>{["Fecha", "Presentación", "Movimiento", "Cambio", "Quedó", "Detalle", "Quién"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {moves.rows.map((m) => (
                  <tr key={m.id} className="border-t align-top">
                    <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-muted">{stamp(m.at)}</td>
                    <td className="px-4 py-2.5">{m.label}</td>
                    <td className="px-4 py-2.5">{movementLabel[m.kind] ?? m.kind}</td>
                    <td className="px-4 py-2.5 font-semibold tabular-nums">{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
                    <td className="px-4 py-2.5 tabular-nums">{m.stockAfter ?? "sin control"}</td>
                    <td className="px-4 py-2.5 [overflow-wrap:anywhere]">{[m.orderId && `Pedido ${m.orderId}`, m.reason].filter(Boolean).join(" · ")}</td>
                    <td className="px-4 py-2.5">{m.actorName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pages > 1 && (
          <nav aria-label="Páginas" className="mt-4 flex items-center justify-between text-sm">
            {page > 1 ? <Link href={link(page - 1)} className="btn-ghost">← Más recientes</Link> : <span />}
            <span className="text-muted">Página {page} de {pages}</span>
            {page < pages ? <Link href={link(page + 1)} className="btn-ghost">Más antiguos →</Link> : <span />}
          </nav>
        )}
      </section>
    </div>
  );
}
