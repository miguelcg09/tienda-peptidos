import Link from "next/link";
import { getProducts } from "@/lib/catalog";
import { formatCLP } from "@/lib/products";
import { ProductImage } from "@/components/ProductImage";
import { removeProduct, setOnlyAuthorized, toggleProductVisible } from "../actions";
import { isBlocked, regulatoryLabel } from "@/lib/regulatory";
import { ConfirmButton } from "../ConfirmButton";
import { requirePage } from "@/lib/admin";
import { getSettings } from "@/lib/settings";
import { catLabel } from "@/lib/copy";

export const dynamic = "force-dynamic";

export default async function Productos() {
  await requirePage();
  const { textos, soloAutorizados } = await getSettings();
  const products = await getProducts({ includeHidden: true });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Productos</h1>
          <p className="mt-1 text-sm text-muted">{products.length} productos. Los ocultos no se muestran en la tienda.</p>
        </div>
        <Link href="/admin/productos/nuevo" className="btn-primary text-sm">+ Nuevo producto</Link>
      </div>

      <form action={setOnlyAuthorized.bind(null, !soloAutorizados)} className="mt-6 flex flex-wrap items-center gap-3 rounded-card border bg-surface px-5 py-3 text-sm">
        <p className="min-w-0 grow basis-64">
          <strong>Vender solo productos con autorización verificada: {soloAutorizados ? "activado" : "desactivado"}.</strong>{" "}
          <span className="text-muted">{soloAutorizados ? "Los productos sin ese estado no aparecen en la tienda ni se pueden comprar." : "Hoy se venden también los pendientes de revisión. El estado se define al editar cada producto."}</span>
        </p>
        <ConfirmButton message={soloAutorizados ? "¿Desactivar la regla? Volverán a la venta los productos visibles sin autorización verificada (los suspendidos no)." : "¿Activar la regla? Saldrán de la tienda todos los productos que no estén marcados como «Comercialización autorizada»."} className="btn-ghost text-sm">{soloAutorizados ? "Desactivar" : "Activar"}</ConfirmButton>
      </form>

      <div className="mt-8 space-y-3">
        {products.map((p) => (
          <div key={p.slug} className={`flex flex-wrap items-center gap-4 rounded-card border bg-surface p-4 ${p.visible ? "" : "opacity-60"}`}>
            <div className="grid h-16 w-12 shrink-0 place-items-center rounded-btn bg-tint/5">
              <ProductImage product={p} className="h-full w-full" />
            </div>
            <div className="min-w-0 grow">
              <p className="font-semibold">
                {p.name}
                {p.featured && <span className="ml-2 rounded-full bg-accent-2/15 px-2 py-0.5 text-[0.8125rem] font-semibold uppercase text-accent-2">Destacado</span>}
                {!p.visible && <span className="ml-2 rounded-full bg-tint/10 px-2 py-0.5 text-[0.8125rem] font-semibold uppercase text-muted">Oculto</span>}
                {isBlocked(p.regulatoryStatus ?? "pendiente", soloAutorizados) && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-[0.8125rem] font-semibold uppercase text-red-800">Fuera de venta</span>}
              </p>
              <p className="text-xs text-muted">{catLabel(textos, p.category)} · orden {p.sort} · {regulatoryLabel[p.regulatoryStatus ?? "pendiente"]}</p>
              <p className="mt-1 text-sm text-muted">
                {p.variants.map((v) => `${v.label} ${formatCLP(v.price)}${v.stock != null ? ` (stock ${v.stock})` : ""}`).join(" · ")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link href={`/admin/productos/${p.slug}`} className="btn-ghost text-sm">Editar</Link>
              <form action={toggleProductVisible.bind(null, p.slug, !p.visible)}>
                <button className="btn-ghost text-sm">{p.visible ? "Ocultar" : "Mostrar"}</button>
              </form>
              <form action={removeProduct.bind(null, p.slug)}>
                <ConfirmButton message={`¿Borrar «${p.name}»? Se elimina el producto con todas sus presentaciones y no se puede deshacer. Si solo quieres sacarlo de la tienda, usa «Ocultar».`} className="inline-flex min-h-10 items-center px-3 text-sm text-red-700 hover:underline dark:text-red-300">Borrar</ConfirmButton>
              </form>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
