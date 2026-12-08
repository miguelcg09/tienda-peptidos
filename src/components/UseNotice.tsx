"use client";

import { useT } from "./T";

// Aviso de uso junto a cada punto de compra: ficha, catálogo, carrito y confirmación.
// Texto editable en /admin/textos (grupo "Avisos de uso"). Sin emojis ni íconos de advertencia, solo tipografía y borde.
export function UseNotice({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <p
      data-testid="aviso-uso"
      className={`flex gap-3 rounded-card border-2 border-fg bg-bg px-3 py-2.5 text-[0.8125rem] leading-snug ${className}`}
    >
      <span aria-hidden="true" className="mt-[0.3em] h-2.5 w-2.5 shrink-0 bg-fg" />
      <span>
        <strong className="font-semibold">{t("aviso.titulo")}</strong> {t("aviso.texto")}
      </span>
    </p>
  );
}
