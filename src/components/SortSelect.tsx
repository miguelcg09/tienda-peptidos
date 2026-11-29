"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { catalogSorts, type CatalogSort } from "@/lib/products";

// Selector de orden del catálogo: guarda la elección en la URL (?orden=) para que se pueda compartir.
export function SortSelect({ value }: { value: CatalogSort }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <select
      value={value}
      aria-label="Ordenar productos"
      className="field mt-0! w-auto py-2 text-sm"
      onChange={(e) => {
        const next = new URLSearchParams(params.toString());
        if (e.target.value === "destacados") next.delete("orden");
        else next.set("orden", e.target.value);
        const qs = next.toString();
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      }}
    >
      {catalogSorts.map((o) => <option key={o.id} value={o.id} className="bg-surface">{o.label}</option>)}
    </select>
  );
}
