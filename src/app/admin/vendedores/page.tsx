import { requirePage } from "@/lib/admin";
import { resolvePeriod } from "@/lib/period";
import { formatCLP } from "@/lib/products";
import { listSellers, sellerStats } from "@/lib/sellers";
import { publicUrl } from "@/lib/site";
import { removeSeller, saveSellerAction, toggleSeller } from "../actions";
import { ConfirmButton } from "../ConfirmButton";
import { PeriodBar } from "../PeriodBar";

export const dynamic = "force-dynamic";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function Vendedores({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePage();
  const sp = await searchParams;
  const period = resolvePeriod({ preset: one(sp.preset) ?? "mes", desde: one(sp.desde), hasta: one(sp.hasta), agrupar: one(sp.agrupar) });
  const [sellers, stats] = await Promise.all([listSellers(), sellerStats(period)]);
  const site = publicUrl();
  const empty = { orders: 0, sales: 0, commission: 0, pending: 0 };
  const total = [...stats.values()].reduce((a, s) => ({ orders: a.orders + s.orders, sales: a.sales + s.sales, commission: a.commission + s.commission, pending: a.pending + s.pending }), empty);
  // Códigos que tienen ventas pero ya no existen como vendedor (se borraron): se muestran igual para no perder la comisión.
  const orphans = [...stats.keys()].filter((c) => !sellers.some((s) => s.code === c));

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Vendedores</h1>
        <p className="mt-1 text-sm text-muted">
          Cada vendedor tiene un código. El cliente lo escribe en el checkout («Código de referido») o llega con su enlace, que lo deja escrito.
          La comisión se calcula sobre los productos con descuento, sin el envío, y solo cuenta cuando el pedido está pagado.
        </p>
      </div>
      {one(sp.guardado) && <p className="rounded-btn bg-accent/10 p-3 text-sm text-accent">Vendedor guardado.</p>}

      <form action={saveSellerAction} className="grid gap-4 rounded-card border bg-surface p-5 sm:grid-cols-[1fr_1.5fr_8rem_auto] sm:items-end">
        <label className="text-sm">Código<input name="code" required maxLength={30} placeholder="JUAN10" className="field uppercase" /></label>
        <label className="text-sm">Nombre<input name="name" required maxLength={80} placeholder="Juan Pérez" className="field" /></label>
        <label className="text-sm">Comisión (%)<input name="pct" type="number" min={0} max={50} required defaultValue={10} className="field" /></label>
        <button className="btn-primary text-sm">Crear o actualizar</button>
      </form>

      <PeriodBar base="/admin/vendedores" period={period} />

      {sellers.length === 0 && orphans.length === 0 ? (
        <p className="text-muted">Todavía no hay vendedores.</p>
      ) : (
        <div className="overflow-x-auto rounded-card border bg-surface" role="region" aria-label="Ventas por vendedor" tabIndex={0}>
          <table className="w-full text-sm" data-testid="tabla-vendedores">
            <caption className="sr-only">Ventas y comisiones por vendedor, {period.label}</caption>
            <thead className="text-left text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Vendedor</th>
                <th className="px-4 py-3 font-medium">Comisión</th>
                <th className="px-4 py-3 text-right font-medium">Pedidos pagados</th>
                <th className="px-4 py-3 text-right font-medium">Ventas</th>
                <th className="px-4 py-3 text-right font-medium">A pagar</th>
                <th className="px-4 py-3 font-medium"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody className="divide-y-2">
              {sellers.map((s) => {
                const st = stats.get(s.code) ?? empty;
                const link = `${site}/?ref=${encodeURIComponent(s.code)}`;
                return (
                  <tr key={s.code} className={s.active ? "" : "text-muted"}>
                    <td className="px-4 py-3 align-top">
                      <p className="font-mono font-semibold">{s.code}{!s.active && <span className="ml-2 rounded-full bg-tint/10 px-2 py-0.5 font-sans text-xs font-medium">inactivo</span>}</p>
                      <p>{s.name}</p>
                      <p className="mt-1 text-xs text-muted [overflow-wrap:anywhere]">Enlace: <span className="font-mono">{link}</span></p>
                    </td>
                    <td className="px-4 py-3 align-top">{s.pct} %</td>
                    <td className="px-4 py-3 text-right align-top tabular-nums">{st.orders}{st.pending > 0 && <span className="block text-xs text-muted">+{st.pending} sin pagar</span>}</td>
                    <td className="px-4 py-3 text-right align-top tabular-nums">{formatCLP(st.sales)}</td>
                    <td className="px-4 py-3 text-right align-top font-semibold tabular-nums">{formatCLP(st.commission)}</td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex justify-end gap-1 whitespace-nowrap">
                        <form action={toggleSeller.bind(null, s.code, !s.active)}>
                          <button className="inline-flex min-h-10 items-center px-3 text-sm text-accent hover:underline">{s.active ? "Desactivar" : "Activar"}</button>
                        </form>
                        <form action={removeSeller.bind(null, s.code)}>
                          <ConfirmButton message={`¿Eliminar al vendedor ${s.code}? Los pedidos ya hechos con su código conservan la comisión.`} className="inline-flex min-h-10 items-center px-3 text-sm text-red-700 hover:underline dark:text-red-300">Eliminar</ConfirmButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {orphans.map((code) => {
                const st = stats.get(code)!;
                return (
                  <tr key={code} className="text-muted">
                    <td className="px-4 py-3 font-mono">{code} <span className="font-sans text-xs">(eliminado)</span></td>
                    <td className="px-4 py-3">—</td>
                    <td className="px-4 py-3 text-right tabular-nums">{st.orders}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatCLP(st.sales)}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatCLP(st.commission)}</td>
                    <td />
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="border-t-2 font-semibold">
              <tr>
                <td className="px-4 py-3" colSpan={2}>Total {period.label.toLowerCase()}</td>
                <td className="px-4 py-3 text-right tabular-nums">{total.orders}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCLP(total.sales)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCLP(total.commission)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
