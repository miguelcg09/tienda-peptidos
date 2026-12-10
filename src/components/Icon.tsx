// Íconos de línea del sitio: 24 px, trazo de 1,75, color heredado. Solo los que cumplen una función
// (buscar, abrir el menú, carrito, descargar y los cuatro datos de compra); ninguno es decorativo.
const paths = {
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  // Descargar un archivo
  download: <path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  cart: (
    <>
      <path d="M5.5 8h13l-1 11.5h-11L5.5 8Z" />
      <path d="M9 8V7a3 3 0 0 1 6 0v1" />
    </>
  ),
  // Seguimiento: ruta con punto de llegada
  route: (
    <>
      <circle cx="6" cy="18" r="2" />
      <path d="M8 18h6.5a3.5 3.5 0 0 0 0-7h-5a3.5 3.5 0 0 1 0-7H16" />
      <path d="m14.5 2.5 2 1.5-2 1.5" />
    </>
  ),
  // Pago en pesos
  peso: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M14.6 9.3c-.5-.9-1.5-1.4-2.7-1.4-1.5 0-2.6.8-2.6 2s1 1.7 2.7 2.1c1.7.4 2.7.9 2.7 2.1s-1.1 2-2.7 2c-1.2 0-2.2-.5-2.7-1.4M12 6.3v1.6m0 8.2v1.6" />
    </>
  ),
  // Despacho el mismo día
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  // Pedido dañado: caja con marca de revisión
  box: (
    <>
      <path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9Z" />
      <path d="m3.5 7.5 8.5 4.5 8.5-4.5M12 12v9" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
  // Categorías (menú Colección, fichas y página de producto). Íconos simples, sin moléculas.
  // Regeneración: brote que crece desde la base
  "cat-regeneracion": (
    <>
      <path d="M12 21v-9" />
      <path d="M12 12c0-3.6 2.4-6 6.5-6 0 3.8-2.5 6-6.5 6Z" />
      <path d="M12 15c0-2.9-2-4.8-5.5-4.8 0 3 2.1 4.8 5.5 4.8Z" />
      <path d="M7 21h10" />
    </>
  ),
  // Composición corporal: medidor con aguja
  "cat-metabolico": (
    <>
      <path d="M3.5 16a8.5 8.5 0 0 1 17 0" />
      <path d="M12 16l4-5" />
      <circle cx="12" cy="16" r="1.4" />
      <path d="M6.2 11.3l1 .9M12 7.5V9M17.8 11.3l-1 .9" />
    </>
  ),
  // Vitalidad: pulso
  "cat-eje-gh": <path d="M3 12.5h4l2.2-5.5 4.2 11 2.4-5.5H21" />,
  // Enfoque: diana
  "cat-cognicion": (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="0.9" fill="currentColor" />
    </>
  ),
  // Insumos: gota de diluyente
  "cat-insumos": (
    <>
      <path d="M12 3.5c3 3.8 5.5 7 5.5 10.2a5.5 5.5 0 0 1-11 0C6.5 10.5 9 7.3 12 3.5Z" />
      <path d="M9.6 14.6a2.5 2.5 0 0 0 2.2 2.2" />
    </>
  ),
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 24, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {paths[name]}
    </svg>
  );
}

// Ícono de una categoría (ids fijos de src/lib/products.ts)
export function CategoryIcon({ c, size = 20, className }: { c: "regeneracion" | "metabolico" | "eje-gh" | "cognicion" | "insumos"; size?: number; className?: string }) {
  return <Icon name={`cat-${c}`} size={size} className={className} />;
}
