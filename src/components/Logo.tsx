// Logos oficiales de NeoPep CL (archivos en public/brand, entregados por la marca; no se redibujan).
// - "color": versión principal, para fondos claros.
// - "blanco": blanco con aqua, para fondos oscuros (azul petróleo).
// `descriptor` agrega "Péptidos de investigación" bajo el nombre: se usa donde el logo es grande (pie, correos);
// en el encabezado se omite porque a ese tamaño el descriptor no se alcanza a leer.
// El nombre accesible lo pone quien lo usa (texto oculto junto al logo).
const FILES = {
  color: { full: "/brand/neopep-logo.svg", short: "/brand/neopep-logo-sin-descriptor.svg", w: 510, h: 114 },
  blanco: { full: "/brand/neopep-logo-blanco.svg", short: "/brand/neopep-logo-blanco-sin-descriptor.svg", w: 550, h: 154 },
} as const;

export function Logo({ className = "", variant = "color", descriptor = false }: { className?: string; variant?: keyof typeof FILES; descriptor?: boolean }) {
  const f = FILES[variant];
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={descriptor ? f.full : f.short} width={f.w} height={f.h} alt="" aria-hidden="true" className={`block ${className}`} />;
}

// Isotipo solo: para espacios reducidos (panel, íconos).
export function Isotipo({ className = "" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/brand/neopep-isotipo.svg" width={120} height={120} alt="" aria-hidden="true" className={`block ${className}`} />;
}
