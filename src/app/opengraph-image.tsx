import { ImageResponse } from "next/og";
import { getSettings } from "@/lib/settings";
import { getPalette } from "@/lib/palettes";
import { LOGO_CHILE, LOGO_HEIGHT, LOGO_PEPLABS, LOGO_WIDTH_FULL } from "@/lib/logo";

// Vista previa al compartir el sitio (WhatsApp, redes, Google). Las fichas de producto tienen la suya.
export const alt = "Peplabs Chile";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function Image() {
  const settings = await getSettings();
  const pal = getPalette(settings.palette).light;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
          padding: 72, background: pal.bg, color: pal.fg, fontFamily: "sans-serif",
        }}
      >
        <svg width={Math.round((96 * LOGO_WIDTH_FULL) / LOGO_HEIGHT)} height="96" viewBox={`0 0 ${LOGO_WIDTH_FULL} ${LOGO_HEIGHT}`}>
          <rect width={LOGO_HEIGHT} height={LOGO_HEIGHT} rx="26" fill="#1c2f6e" />
          <g transform={`scale(${LOGO_HEIGHT / 512})`}>
            <rect x="133" y="111" width="64" height="290" fill="#fff" />
            <circle cx="275" cy="215" r="72" fill="none" stroke="#fff" strokeWidth="64" />
            <circle cx="275" cy="215" r="40" fill="#2bb3d9" />
          </g>
          <path d={LOGO_PEPLABS} fill="#1c2f6e" />
          <path d={LOGO_CHILE} fill="#5d625a" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <span style={{ fontSize: 88, fontWeight: 800, lineHeight: 1.05 }}>Péptidos de grado investigación</span>
          <span style={{ fontSize: 36, color: pal.muted }}>Pago en pesos · Despacho con seguimiento a todo Chile</span>
        </div>
        <div style={{ display: "flex", gap: 20, fontSize: 28 }}>
          <span style={{ padding: "12px 28px", borderRadius: 999, background: pal.accent, color: pal.onAccent, fontWeight: 700 }}>Mayores de 18 años</span>
          <span style={{ padding: "12px 28px", borderRadius: 999, border: `2px solid ${pal.muted}` }}>Solo para investigación</span>
        </div>
      </div>
    ),
    size,
  );
}
