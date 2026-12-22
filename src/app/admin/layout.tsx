import Link from "next/link";
import type { Metadata } from "next";
import { currentActor } from "@/lib/auth";
import { pendingReviewCount } from "@/lib/reviews";
import { Isotipo } from "@/components/Logo";
import { AdminNav } from "./AdminNav";

export const metadata: Metadata = { title: "Administración", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const nav = [
  { href: "/admin/ventas", label: "Ventas" },
  { href: "/admin/reportes", label: "Reportes" },
  { href: "/admin/pedidos", label: "Pedidos" },
  { href: "/admin/productos", label: "Productos" },
  { href: "/admin/inventario", label: "Inventario" },
  { href: "/admin/cupones", label: "Cupones" },
  { href: "/admin/vendedores", label: "Vendedores" },
  { href: "/admin/resenas", label: "Reseñas" },
  { href: "/admin/suscriptores", label: "Suscriptores" },
  { href: "/admin/textos", label: "Textos" },
  { href: "/admin/ajustes", label: "Ajustes" },
  { href: "/admin/usuarios", label: "Equipo" },
  { href: "/admin/auditoria", label: "Auditoría" },
];

const logout = (
  <form method="post" action="/admin/salir">
    <button className="inline-flex min-h-10 items-center px-2 text-sm text-muted sm:px-3 hover:text-fg">Salir</button>
  </form>
);

// Cada persona entra con su propia cuenta. El layout solo dibuja el marco: cada página decide si hay acceso
// (requirePage) antes de leer datos.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await currentActor();
  // Sin sesión se muestra solo la página (la de ingreso, o una redirección): el panel no se dibuja.
  if (!actor) return <>{children}</>;

  // Sesión de instalación o clave por cambiar: solo se ve la tarea pendiente, sin el resto del panel.
  if (actor.bootstrap || actor.mustChange) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <div className="mb-8 flex flex-wrap items-center gap-2 border-b-2 pb-4">
          <span className="mr-2 inline-flex items-center gap-2 font-display text-lg font-semibold"><Isotipo className="h-7 w-7" />Administración</span>
          <div className="ml-auto">{logout}</div>
        </div>
        {children}
      </div>
    );
  }

  const pendingReviews = await pendingReviewCount();
  const items = nav.map((n) => (n.href === "/admin/resenas" ? { ...n, badge: pendingReviews } : n));
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-8">
      <div className="mb-8 border-b-2 pb-4">
        <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link href="/admin/ventas" className="mr-auto inline-flex min-h-10 items-center gap-2.5 font-display text-lg font-semibold"><Isotipo className="h-8 w-8" />Panel</Link>
          <Link href="/" className="inline-flex min-h-10 items-center px-2 text-sm text-muted sm:px-3 hover:text-fg">Ver tienda</Link>
          <Link href="/admin/cuenta" className="inline-flex min-h-10 items-center px-2 text-sm text-muted sm:px-3 hover:text-fg" aria-label={`Mi cuenta: ${actor.name}`}>
            {actor.name}
          </Link>
          {logout}
        </div>
        <AdminNav items={items} />
      </div>
      {children}
    </div>
  );
}
