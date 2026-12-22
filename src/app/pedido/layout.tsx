import type { Metadata } from "next";

// Página personal: con título propio y fuera de los buscadores.
export const metadata: Metadata = { title: "Seguir mi pedido", robots: { index: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
