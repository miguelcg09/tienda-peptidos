import type { Metadata } from "next";
import { Inter, Montserrat } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/components/CartProvider";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CartDrawer } from "@/components/CartDrawer";
import { getProducts } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";
import { getPalette, paletteCss } from "@/lib/palettes";
import { hasBankData, toStoreSettings } from "@/lib/config";
import { cardProviderName } from "@/lib/payments";
import { ContactBubble } from "@/components/ContactBubble";
import { RefCapture } from "@/components/RefCapture";
import { RevealAll } from "@/components/RevealAll";
import { publicUrl } from "@/lib/site";

// Tipografía de NeoPep CL: Inter para leer, formularios, tablas y botones; Montserrat para títulos y destacados.
// "latin" ya trae todas las letras del español; el resto se descarga solo si una página lo usa.
const sans = Inter({ subsets: ["latin"], variable: "--font-inter" });
const display = Montserrat({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-montserrat" });

// El catálogo y los ajustes viven en la base de datos, así que todo se renderiza por petición.
export const dynamic = "force-dynamic";

export async function generateViewport() {
  const p = getPalette((await getSettings()).palette);
  return {
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: p.light.bg },
      { media: "(prefers-color-scheme: dark)", color: p.dark.bg },
    ],
  };
}

const siteUrl = publicUrl();

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const description = "Péptidos de investigación en Chile. Pago en pesos y despacho con seguimiento a todo Chile. Solo para uso en investigación, mayores de 18.";
  const title = `Péptidos de investigación en Chile | ${s.name}`;
  return {
    metadataBase: new URL(siteUrl),
    title: { default: title, template: `%s · ${s.name}` },
    description,
    openGraph: { type: "website", siteName: s.name, locale: "es_CL", title, description },
    twitter: { card: "summary_large_image" },
    applicationName: s.name,
    formatDetection: { telephone: false, email: false, address: false },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [catalog, settings] = await Promise.all([getProducts(), getSettings()]);
  const palette = getPalette(settings.palette);
  const provider = cardProviderName();
  const storeSettings = toStoreSettings(settings, { card: provider !== null, test: provider === "mock", transfer: hasBankData(settings) });
  return (
    <html lang="es-CL" className={`${sans.variable} ${display.variable}`}>
      <body className="font-sans antialiased">
        {/* Paleta elegida en /admin/ajustes */}
        <style dangerouslySetInnerHTML={{ __html: paletteCss(palette) }} />
        <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-card focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent">
          Saltar al contenido
        </a>
        <StoreProvider catalog={catalog} settings={storeSettings}>
          <Header />
          <main id="contenido" tabIndex={-1} className="outline-none">{children}</main>
          <Footer settings={storeSettings} />
          <CartDrawer />
          <ContactBubble />
          <RefCapture />
          <RevealAll />
        </StoreProvider>
      </body>
    </html>
  );
}
