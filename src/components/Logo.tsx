import { LOGO_CHILE, LOGO_HEIGHT, LOGO_PEPLABS, LOGO_WIDTH_FULL, LOGO_WIDTH_SHORT } from "@/lib/logo";

// Colores de la marca: fijos, no cambian con la paleta del sitio.
const NAVY = "#1c2f6e";
const CYAN = "#2bb3d9";
const MUTED = "#5d625a";

// La "p" de muestra: palo + anillo, con el centro en cian. Dibujada en una grilla de 512 y escalada al tamaño del logo.
function Tile() {
  return (
    <g>
      <rect width={LOGO_HEIGHT} height={LOGO_HEIGHT} rx="26" fill={NAVY} />
      <g transform={`scale(${LOGO_HEIGHT / 512})`}>
        <rect x="133" y="111" width="64" height="290" fill="#fff" />
        <circle cx="275" cy="215" r="72" fill="none" stroke="#fff" strokeWidth="64" />
        <circle cx="275" cy="215" r="40" fill={CYAN} />
      </g>
    </g>
  );
}

// Logo completo: ícono + "peplabs chile". Con `responsive`, en pantallas chicas se omite "chile" para que el encabezado
// no se desborde. El nombre accesible lo pone quien lo usa (texto oculto junto al logo).
export function Logo({ className = "", responsive = false }: { className?: string; responsive?: boolean }) {
  const full = (
    <svg aria-hidden="true" focusable="false" viewBox={`0 0 ${LOGO_WIDTH_FULL} ${LOGO_HEIGHT}`} className={`${className} ${responsive ? "hidden sm:block" : "block"}`}>
      <Tile />
      <path d={LOGO_PEPLABS} fill={NAVY} />
      <path d={LOGO_CHILE} fill={MUTED} />
    </svg>
  );
  if (!responsive) return full;
  return (
    <>
      <svg aria-hidden="true" focusable="false" viewBox={`0 0 ${LOGO_WIDTH_SHORT} ${LOGO_HEIGHT}`} className={`${className} block sm:hidden`}>
        <Tile />
        <path d={LOGO_PEPLABS} fill={NAVY} />
      </svg>
      {full}
    </>
  );
}
