"use client";

import { formatCLP } from "@/lib/products";
import { useCart } from "./CartProvider";

// Falta para la compra mínima (0 si no hay mínimo o ya se alcanzó).
export function useMinOrderGap() {
  const { settings, subtotal } = useCart();
  return settings.minOrder > 0 && subtotal < settings.minOrder ? settings.minOrder - subtotal : 0;
}

// Aviso de compra mínima: se muestra mientras el carrito no llega al monto configurado en Ajustes.
export function MinOrderNote({ className = "" }: { className?: string }) {
  const { settings } = useCart();
  const gap = useMinOrderGap();
  if (!gap) return null;
  return (
    <p role="status" className={`rounded-card border-2 border-amber-500/40 bg-amber-400/10 p-3 text-sm text-amber-900 ${className}`}>
      La compra mínima es de <strong>{formatCLP(settings.minOrder)}</strong> en productos. Te faltan <strong>{formatCLP(gap)}</strong>.
    </p>
  );
}
