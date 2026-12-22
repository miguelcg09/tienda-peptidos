import { activeCouriers, courierSlots } from "@/lib/config";
import { BLUEX_EXTREMO, bluexDefault } from "@/lib/bluex";
import { getRegion, regiones } from "@/lib/comunas";
import { getSettings } from "@/lib/settings";
import { resetLegalAction, saveSettingsAction } from "../actions";
import { palettes } from "@/lib/palettes";
import { legalPlaceholders } from "@/lib/legal";
import { requirePage } from "@/lib/admin";

export const dynamic = "force-dynamic";

export default async function Ajustes({ searchParams }: { searchParams: Promise<{ guardado?: string }> }) {
  await requirePage();
  const { guardado } = await searchParams;
  const s = await getSettings();
  const bx = { ...bluexDefault, ...s.bluex };
  const rm = getRegion("Metropolitana")?.comunas ?? [];

  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-3xl font-bold">Ajustes</h1>
      {guardado && <p className="mt-4 rounded-lg bg-accent/10 p-3 text-sm text-accent">Cambios guardados.</p>}

      <form action={saveSettingsAction} className="mt-8 space-y-8 [&_details]:min-w-0 [&_fieldset]:min-w-0">
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-2 font-semibold">Tienda</legend>
          <label className="text-sm">Nombre<input name="name" required defaultValue={s.name} className="field" /></label>
          <label className="text-sm">Lema (bajo el nombre)<input name="tagline" defaultValue={s.tagline} className="field" /></label>
          <label className="text-sm">Correo de contacto<input name="email" type="email" defaultValue={s.email} className="field" /></label>
          <label className="text-sm">WhatsApp<input name="whatsapp" defaultValue={s.whatsapp} className="field" /></label>
          <label className="text-sm">Instagram (usuario o enlace, opcional)<input name="instagram" defaultValue={s.instagram} placeholder="@neopepcl" className="field" /></label>
        </fieldset>

        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-2 font-semibold">Apariencia</legend>
          <p className="text-xs text-muted sm:col-span-2">Elige la combinación de colores. Cada una tiene versión clara y oscura; el visitante ve la de su sistema.</p>
          {palettes.map((p) => (
            <label key={p.id} className="flex cursor-pointer items-start gap-3 rounded-2xl border bg-surface p-4 has-[:checked]:border-accent has-[:checked]:ring-2 has-[:checked]:ring-accent/30">
              <input type="radio" name="palette" value={p.id} defaultChecked={s.palette === p.id} className="mt-1" />
              <span className="grow">
                <span className="block font-medium">{p.name}</span>
                <span className="block text-xs text-muted">{p.blurb}</span>
                <span className="mt-2 flex gap-1">
                  {[p.light.bg, p.light.surface, p.light.accent, p.light.accent2, p.dark.bg, p.dark.surface, p.dark.accent, p.dark.accent2].map((c, i) => (
                    <span key={i} className="h-5 w-5 rounded-full border" style={{ background: c }} />
                  ))}
                </span>
              </span>
            </label>
          ))}
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-2 font-semibold">Envío</legend>
          <label className="text-sm">Costo de envío (CLP)<input name="shippingCost" type="number" min={0} defaultValue={s.shippingCost} className="field" /></label>
          <label className="text-sm">Envío gratis desde (CLP)<input name="freeShippingFrom" type="number" min={0} defaultValue={s.freeShippingFrom} className="field" /></label>
          <label className="text-sm">Compra mínima (CLP)<input name="minOrder" type="number" min={0} step={1000} defaultValue={s.minOrder} className="field" />
            <span className="mt-1 block text-xs text-muted">Monto mínimo en productos para poder pagar. 0 = sin mínimo.</span>
          </label>
          <label className="text-sm">Descuento por reseña (%)<input name="reviewRewardPct" type="number" min={0} max={50} defaultValue={s.reviewRewardPct} className="field" />
            <span className="mt-1 block text-xs text-muted">Al publicar una reseña, el cliente recibe por correo un cupón de un solo uso por este %, válido 90 días. 0 = sin premio.</span>
          </label>
          <details className="sm:col-span-2 rounded-card border-2 p-4" open={bx.active} data-testid="bluex-ajustes">
            <summary className="text-sm font-semibold">Calculadora Blue Express (tarifa Pyme XS, hasta 0,5 kg)</summary>
            <p className="mt-2 text-xs text-muted">Al activarla, el checkout calcula el envío según la región y comuna del cliente, saliendo desde Santiago, y ofrece solo «Blue Express a domicilio» y «Retiro en Punto Blue Express». Reemplaza el costo por región y los métodos de abajo. El envío gratis sigue aplicando. Valores con IVA, del tarifario de Blue Express.</p>
            <label className="mt-3 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="bluex_active" defaultChecked={bx.active} /> Usar la calculadora Blue Express</label>
            <div className="mt-3 overflow-x-auto">
              <table className="text-sm">
                <thead><tr className="text-left text-xs text-muted"><th className="pr-3 font-normal"><span className="sr-only">Modalidad</span></th><th className="pr-3 font-normal">Santiago → Santiago</th><th className="pr-3 font-normal">Santiago → Centro</th><th className="font-normal">Santiago → Extremo</th></tr></thead>
                <tbody>
                  {(["home", "point"] as const).map((k) => (
                    <tr key={k}>
                      <th scope="row" className="pr-3 text-left font-normal">{k === "home" ? "A domicilio" : "Punto Blue Express"}</th>
                      {[0, 1, 2].map((i) => (
                        <td key={i} className="py-1 pr-3"><input name={`bluex_${k}_${i}`} inputMode="numeric" defaultValue={bx[k][i]} aria-label={`${k === "home" ? "A domicilio" : "Punto"}, zona ${["Santiago", "Centro", "Extremo"][i]}`} className="field mt-0! w-28 py-1.5 text-right" /></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted">Zona Extremo: {BLUEX_EXTREMO.join(", ")}. Zona Centro: de Atacama a Los Lagos. Blue Express aclara que la zona Santiago no incluye todas las comunas de la R.M.: marca las que tu cotizador dé como fuera de Santiago y se cobrarán con la tarifa Centro.</p>
            <fieldset className="mt-2 grid grid-cols-2 gap-x-4 text-xs sm:grid-cols-4">
              <legend className="sr-only">Comunas de la R.M. fuera de la zona Santiago</legend>
              {rm.map((c) => (
                <label key={c} className="flex min-h-7 items-center gap-1.5"><input type="checkbox" name="bluex_outside" value={c} defaultChecked={bx.outside.includes(c)} />{c}</label>
              ))}
            </fieldset>
          </details>
          <details className="sm:col-span-2 rounded-card border-2 p-4" open={Object.keys(s.shippingByRegion ?? {}).length > 0}>
            <summary className="text-sm font-semibold">Costo de envío por región (opcional)</summary>
            <p className="mt-2 text-xs text-muted">Copia aquí la tarifa de Blue Express para un paquete chico desde tu bodega. La región que dejes vacía usa el costo de envío general. El envío gratis sigue aplicando sobre el monto de arriba.</p>
            <div className="mt-3 grid gap-x-4 gap-y-2 sm:grid-cols-2">
              {regiones.map((r, i) => (
                <label key={r} className="flex items-center justify-between gap-3 text-sm">
                  <span>{r}</span>
                  <input name={`envio_${i}`} inputMode="numeric" defaultValue={s.shippingByRegion?.[r] ?? ""} placeholder={String(s.shippingCost)} className="field mt-0! w-28 py-1.5 text-right" />
                </label>
              ))}
            </div>
          </details>
          <details className="sm:col-span-2 rounded-card border-2 p-4" open={activeCouriers(s).length > 0}>
            <summary className="text-sm font-semibold">Métodos de envío que elige el cliente (opcional)</summary>
            <p className="mt-2 text-xs text-muted">Marca los que ofreces. El precio de cada uno es el costo de la región más el recargo que pongas aquí (usa un número negativo para cobrar menos, por ejemplo en retiro en sucursal). Si no marcas ninguno, el checkout no muestra el selector.</p>
            <div className="mt-3 grid gap-2">
              {courierSlots.map((d) => {
                const c = { ...d, ...(s.couriers ?? []).find((x) => x.id === d.id) };
                return (
                  <div key={d.id} className="grid items-center gap-2 text-sm sm:grid-cols-[auto_10rem_minmax(0,1fr)_7rem]">
                    <label className="flex items-center gap-2"><input type="checkbox" name={`courier_${d.id}_active`} defaultChecked={c.active} /><span className="sr-only">Ofrecer</span></label>
                    <input name={`courier_${d.id}_name`} defaultValue={c.name} aria-label="Nombre" className="field mt-0! py-1.5" />
                    <input name={`courier_${d.id}_note`} defaultValue={c.note} aria-label="Plazo o detalle" placeholder="Plazo o detalle" className="field mt-0! py-1.5" />
                    <input name={`courier_${d.id}_extra`} defaultValue={c.extra} inputMode="numeric" aria-label="Recargo en CLP" className="field mt-0! py-1.5 text-right" />
                  </div>
                );
              })}
            </div>
          </details>
          <label className="text-sm sm:col-span-2">Enlace de seguimiento del courier
            <input name="trackingUrl" defaultValue={s.trackingUrl} placeholder="Vacío = Blue Express" className="field" />
            <span className="mt-1 block text-xs text-muted">Déjalo vacío para usar Blue Express: el correo de despacho y “Seguir mi pedido” llevan el botón a blue.cl con el número de seguimiento ya puesto. Para otro courier, pega su enlace y reemplaza el número por {"{n}"}.</span>
          </label>
          <label className="text-sm sm:col-span-2">Línea de despacho en la ficha de producto (plazos, empresas de transporte)
            <input name="shippingNote" defaultValue={s.shippingNote} className="field" />
          </label>
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-2 font-semibold">Pedidos</legend>
          <label className="text-sm">Prefijo del número de pedido
            <input name="orderPrefix" defaultValue={s.orderPrefix} maxLength={6} pattern="[A-Za-z0-9]{1,6}" className="field font-mono uppercase" />
            <span className="mt-1 block text-xs text-muted">Solo letras y números, hasta 6. Ej.: NPCL → NPCL-M3K2A9. Los pedidos anteriores mantienen su número.</span>
          </label>
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-2 font-semibold">Pago por transferencia</legend>
          <p className="text-xs text-muted sm:col-span-2">
            Con cuenta y titular completos, el checkout ofrece "Transferencia bancaria": el pedido queda pendiente y tú lo confirmas en Pedidos cuando veas el abono.
            Si los dejas vacíos, la opción no aparece. El pago con tarjeta se activa aparte, con la pasarela (PAYMENT_PROVIDER en Vercel).
          </p>
          <label className="text-sm">Banco<input name="bankName" defaultValue={s.bankName} placeholder="Banco Estado" className="field" /></label>
          <label className="text-sm">Tipo de cuenta<input name="bankAccountType" defaultValue={s.bankAccountType} placeholder="Cuenta corriente / Cuenta RUT" className="field" /></label>
          <label className="text-sm">Número de cuenta<input name="bankAccount" defaultValue={s.bankAccount} className="field" /></label>
          <label className="text-sm">Titular<input name="bankHolder" defaultValue={s.bankHolder} className="field" /></label>
          <label className="text-sm">RUT del titular<input name="bankRut" defaultValue={s.bankRut} className="field" /></label>
          <label className="text-sm">Correo para comprobantes<input name="bankEmail" type="email" defaultValue={s.bankEmail} placeholder="pagos@tudominio.cl" className="field" /></label>
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-2 font-semibold">Datos legales del vendedor</legend>
          <p className="text-xs text-muted sm:col-span-2">Aparecen en el pie de página (y en los textos legales si usas los marcadores). Si aún no existe la empresa, déjalos vacíos.</p>
          <label className="text-sm">Razón social o nombre del vendedor<input name="legalName" defaultValue={s.legalName} placeholder="Mi Empresa SpA" className="field" /></label>
          <label className="text-sm">RUT<input name="legalRut" defaultValue={s.legalRut} placeholder="77.123.456-7" className="field" /></label>
          <label className="text-sm sm:col-span-2">Domicilio comercial<input name="legalAddress" defaultValue={s.legalAddress} placeholder="Calle 123, oficina 4, Providencia, Santiago" className="field" /></label>
          <label className="text-sm">Fecha de vigencia de los documentos<input name="legalUpdated" defaultValue={s.legalUpdated} className="field" /></label>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-2 font-semibold">Textos legales</legend>
          <p className="text-xs text-muted">
            Formato: una línea que empieza con "## " es un título, una línea en blanco separa párrafos y las líneas que empiezan con "- " forman una lista.
            Marcadores que se reemplazan solos: {legalPlaceholders.map(([k, v]) => `${k} (${v})`).join(", ")}.
            Son versiones breves y generales para Chile: haz que un abogado las revise antes de vender.
          </p>
          <label className="block text-sm">Aviso de uso para investigación (aparece en fichas, checkout, correos y pie de página)
            <textarea name="disclaimer" rows={3} defaultValue={s.disclaimer} className="field" />
          </label>
          <label className="block text-sm">Términos y condiciones (/terminos)
            <textarea name="terminos" rows={18} defaultValue={s.terminos} className="field font-mono text-xs" />
          </label>
          <label className="block text-sm">Envíos y devoluciones (/envios)
            <textarea name="envios" rows={14} defaultValue={s.envios} className="field font-mono text-xs" />
          </label>
          <label className="block text-sm">Política de privacidad (/privacidad)
            <textarea name="privacidad" rows={14} defaultValue={s.privacidad} className="field font-mono text-xs" />
          </label>
        </fieldset>

        <button className="btn-primary">Guardar ajustes</button>
      </form>

      <form action={resetLegalAction} className="mt-6 flex flex-wrap items-center gap-3 text-sm text-muted">
        <span>¿Editaste los textos legales y quieres volver a los sugeridos?</span>
        <button className="rounded-full border px-4 py-1.5 text-fg transition hover:border-accent">Restaurar textos sugeridos</button>
      </form>
    </div>
  );
}
