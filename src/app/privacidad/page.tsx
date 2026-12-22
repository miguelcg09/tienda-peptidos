import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { LegalDoc } from "@/components/LegalDoc";

export const metadata: Metadata = { title: "Política de privacidad", description: "Qué datos pedimos al comprar, para qué los usamos, con quién se comparten y cómo pedir que los borremos.", alternates: { canonical: "/privacidad" } };

export default async function Privacidad() {
  const settings = await getSettings();
  return <LegalDoc title="Política de privacidad" text={settings.privacidad} settings={settings} current="/privacidad" />;
}
