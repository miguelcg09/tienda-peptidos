"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/Icon";

export type AdminNavItem = { href: string; label: string; badge?: number };

// Menú del panel: marca la sección actual. En computador va en línea; en celular se pliega en un botón con el nombre de
// la sección, para que el contenido quede a la vista al entrar.
export function AdminNav({ items }: { items: AdminNavItem[] }) {
  const pathname = usePathname();
  const isOn = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const current = items.find((i) => isOn(i.href));
  const total = items.reduce((n, i) => n + (i.badge ?? 0), 0);
  const badge = (n?: number) => (n ? <span className="ml-1.5 rounded-full bg-accent px-1.5 text-xs font-bold text-on-accent">{n}</span> : null);
  const links = (cls: string) =>
    items.map((i) => (
      <Link
        key={i.href}
        href={i.href}
        aria-current={isOn(i.href) ? "page" : undefined}
        className={`inline-flex items-center rounded-btn px-2.5 text-sm transition-colors ${cls} ${isOn(i.href) ? "bg-accent font-semibold text-on-accent [&>span]:bg-white [&>span]:text-accent" : "hover:bg-surface-2"}`}
      >
        {i.label}{badge(i.badge)}
      </Link>
    ));
  return (
    <>
      <nav aria-label="Secciones del panel" className="-mx-2.5 hidden flex-wrap gap-y-1 md:flex">{links("min-h-10")}</nav>
      {/* La clave cambia con la página: al navegar, el menú vuelve a quedar cerrado */}
      <details key={pathname} className="group rounded-btn border md:hidden">
        <summary className="flex min-h-12 list-none items-center gap-2 px-4 text-sm font-semibold">
          <Icon name="menu" size={18} />
          <span>{current?.label ?? "Menú"}</span>
          {badge(total)}
          <span className="ml-auto text-xs font-normal text-muted group-open:hidden">Cambiar sección</span>
          <span className="ml-auto hidden text-xs font-normal text-muted group-open:inline">Cerrar</span>
        </summary>
        <nav aria-label="Secciones del panel" className="grid grid-cols-2 gap-1 border-t p-2">{links("min-h-11")}</nav>
      </details>
    </>
  );
}
