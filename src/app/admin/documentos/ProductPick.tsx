"use client";

import { useState } from "react";

type Option = { slug: string; name: string; variants: { id: string; label: string }[] };

// Al elegir un producto solo se ofrecen sus presentaciones, para no asociar un certificado a otra.
export function ProductPick({ products, slug, variantId, required }: { products: Option[]; slug: string; variantId: string; required: boolean }) {
  const [current, setCurrent] = useState(slug);
  const variants = products.find((p) => p.slug === current)?.variants ?? [];
  return (
    <>
      <label className="text-sm">Producto{required ? "" : " (opcional)"}
        <select name="productSlug" required={required} defaultValue={slug} onChange={(e) => setCurrent(e.target.value)} className="field">
          <option value="">{required ? "Elige un producto" : "Ninguno"}</option>
          {products.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
        </select>
      </label>
      <label className="text-sm">Presentación (opcional)
        <select key={current} name="variantId" defaultValue={current === slug ? variantId : ""} className="field">
          <option value="">Todas</option>
          {variants.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
        </select>
      </label>
    </>
  );
}
