import type { Metadata } from "next";

// Página personal: con título propio y fuera de los buscadores.
export const metadata: Metadata = { title: "Finalizar compra", robots: { index: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
