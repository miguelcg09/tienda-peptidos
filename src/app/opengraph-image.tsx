import { ImageResponse } from "next/og";
import { ogFonts } from "@/lib/og-fonts";
import { BRAND, LOGO_SVG, svgDataUri } from "@/lib/brand";

// Vista previa al compartir el sitio (WhatsApp, redes, Google). Las fichas de producto tienen la suya.
export const alt = "NeoPep CL · Péptidos de investigación";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
          padding: 72, background: BRAND.blanco, color: BRAND.negro, borderBottom: `16px solid ${BRAND.petroleo}`, fontFamily: "Inter",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={svgDataUri(LOGO_SVG)} width={Math.round((120 * 510) / 114)} height={120} alt="" />
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <span style={{ fontFamily: "Montserrat", fontSize: 76, fontWeight: 700, lineHeight: 1.08, letterSpacing: -1, color: BRAND.negro }}>Péptidos de investigación en Chile</span>
          <span style={{ fontSize: 36, color: BRAND.grafito }}>Pago en pesos · Despacho con seguimiento a todo Chile</span>
        </div>
        <div style={{ display: "flex", gap: 20, fontSize: 28 }}>
          <span style={{ padding: "12px 28px", borderRadius: 4, background: BRAND.petroleo, color: BRAND.blanco, fontWeight: 700 }}>Mayores de 18 años</span>
          <span style={{ padding: "12px 28px", borderRadius: 4, border: `2px solid ${BRAND.grafito}`, color: BRAND.grafito }}>Solo para investigación</span>
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
