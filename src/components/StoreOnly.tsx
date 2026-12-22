"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// Partes de la tienda pública (como el pie con el boletín) que no van dentro del panel.
export function StoreOnly({ children }: { children: ReactNode }) {
  return usePathname().startsWith("/admin/") ? null : children;
}
