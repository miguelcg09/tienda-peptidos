"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CONSENT_KEY, PREFS_EVENT, cleanLocation, cleanReferrer, gaId, isTracked } from "@/lib/analytics";

const ID = gaId();
const ACK = "research-ack-v1";
type Choice = "granted" | "denied" | null;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function readChoice(): Choice {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null;
  }
}

// Interruptor oficial de gtag: con window["ga-disable-<ID>"] = true no envía nada. Se apaga fuera de las páginas medidas.
function setDisabled(id: string, off: boolean) {
  (window as unknown as Record<string, boolean>)[`ga-disable-${id}`] = off;
}

// Carga gtag.js una sola vez, ya con el consentimiento dado. Publicidad, Google Signals y personalización quedan apagados.
function load(id: string, path: string) {
  if (window.gtag) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // gtag.js necesita el objeto arguments tal cual (un arreglo no lo procesa).
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  const g = window.gtag;
  g("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    functionality_storage: "denied",
    personalization_storage: "denied",
    security_storage: "denied",
  });
  g("set", "ads_data_redaction", true);
  g("set", "url_passthrough", false);
  g("js", new Date());
  g("config", id, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    page_location: cleanLocation(location.origin, path),
    page_referrer: cleanReferrer(document.referrer, location.origin),
  });
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);
}

function pageView(id: string, path: string) {
  const on = isTracked(path);
  setDisabled(id, !on);
  if (!on || !window.gtag) return;
  const location_ = cleanLocation(location.origin, path);
  window.gtag("set", { page_location: location_ });
  window.gtag("event", "page_view", { page_location: location_, page_title: document.title });
}

// Al retirar el permiso: deja de enviar y borra las cookies _ga que haya dejado Google Analytics.
function revoke(id: string) {
  setDisabled(id, true);
  window.gtag?.("consent", "update", { analytics_storage: "denied" });
  const names = document.cookie.split(";").map((c) => c.split("=")[0].trim()).filter((n) => n === "_ga" || n.startsWith("_ga_"));
  const parts = location.hostname.split(".");
  const domains = parts.map((_, i) => parts.slice(i).join(".")).filter((d) => d.includes("."));
  for (const n of names) {
    document.cookie = `${n}=; Max-Age=0; path=/`;
    for (const d of domains) document.cookie = `${n}=; Max-Age=0; path=/; domain=.${d}`;
  }
}

export function Analytics() {
  const path = usePathname();
  const [choice, setChoice] = useState<Choice>(null);
  const [ready, setReady] = useState(false);
  const [ack, setAck] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!ID) return;
    setChoice(readChoice());
    try { setAck(!!localStorage.getItem(ACK)); } catch {}
    setReady(true);
    const onAck = () => setAck(true);
    const onPrefs = () => setOpen(true);
    window.addEventListener("research-ack", onAck);
    window.addEventListener(PREFS_EVENT, onPrefs);
    return () => {
      window.removeEventListener("research-ack", onAck);
      window.removeEventListener(PREFS_EVENT, onPrefs);
    };
  }, []);

  // Una página vista por cada ruta medida, solo con permiso. El título se lee después de que Next lo actualiza.
  useEffect(() => {
    if (!ID || choice !== "granted") return;
    // Fuera de las páginas medidas se corta el envío de inmediato, antes de cualquier otro evento.
    setDisabled(ID, !isTracked(path));
    if (!isTracked(path) && !window.gtag) return;
    load(ID, path);
    const t = setTimeout(() => pageView(ID, path), 150);
    return () => clearTimeout(t);
  }, [path, choice]);

  const decide = useCallback((c: "granted" | "denied") => {
    try { localStorage.setItem(CONSENT_KEY, c); } catch {}
    if (c === "denied" && ID) revoke(ID);
    setChoice(c);
    setOpen(false);
  }, []);

  if (!ID || !ready || path.startsWith("/admin")) return null;
  // El aviso aparece una vez, después del aviso de ingreso y solo en páginas medidas (no interrumpe el carrito ni el pago).
  const show = open || (choice === null && ack && isTracked(path));
  if (!show) return null;

  return (
    <section
      aria-label="Estadísticas de visitas"
      className="animate-fade fixed inset-x-3 bottom-3 z-50 mx-auto max-w-lg rounded-card border bg-surface p-5 shadow-2xl sm:bottom-5 print:hidden"
    >
      <p className="font-display text-base font-semibold">Estadísticas de visitas</p>
      <p className="mt-2 text-sm text-muted">
        ¿Nos permites medir las visitas con Google Analytics? Solo contamos qué páginas se ven, de forma general. No medimos búsquedas, carrito, pagos ni pedidos, y no usamos publicidad.{" "}
        <Link href="/privacidad" className="underline underline-offset-4">Privacidad</Link>
      </p>
      <div className="mt-4 flex gap-3">
        <button type="button" onClick={() => decide("denied")} className="btn-ghost flex-1 text-sm">Rechazar</button>
        <button type="button" onClick={() => decide("granted")} className="btn-primary flex-1 text-sm">Aceptar</button>
      </div>
    </section>
  );
}

// Enlace del pie para cambiar la decisión cuando quiera. Sin ID de Analytics no se muestra.
export function AnalyticsPrefsLink() {
  if (!ID) return null;
  return (
    <li>
      <button type="button" onClick={() => window.dispatchEvent(new Event(PREFS_EVENT))} className="inline-block py-1 text-left hover:underline underline-offset-4">
        Estadísticas del sitio
      </button>
    </li>
  );
}
