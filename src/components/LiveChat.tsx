"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { tawkSrc } from "@/lib/chat";

type TawkApi = { customStyle?: unknown; onLoad?: () => void; hideWidget?: () => void; showWidget?: () => void };
declare global { interface Window { Tawk_API?: TawkApi; Tawk_LoadStart?: Date } }

const ACK = "research-ack-v1";

// Burbuja de chat de Tawk.to. Se carga recién cuando el visitante aceptó el aviso de +18 y no aparece en el panel.
// En celular sube un poco para no tapar el botón flotante "Agregar" de la ficha.
export function LiveChat() {
  const src = tawkSrc();
  const path = usePathname();
  const hidden = path.startsWith("/admin");

  useEffect(() => {
    if (!src) return;
    const load = () => {
      if (document.getElementById("tawk-script")) return;
      window.Tawk_API = window.Tawk_API || {};
      window.Tawk_API.customStyle = { visibility: { desktop: { position: "br", xOffset: 20, yOffset: 20 }, mobile: { position: "br", xOffset: 12, yOffset: 76 } } };
      window.Tawk_LoadStart = new Date();
      const s = document.createElement("script");
      s.id = "tawk-script";
      s.async = true;
      s.src = src;
      s.charset = "UTF-8";
      s.setAttribute("crossorigin", "*");
      document.body.appendChild(s);
    };
    let acked = false;
    try { acked = !!localStorage.getItem(ACK); } catch {}
    if (acked) { load(); return; }
    window.addEventListener("research-ack", load, { once: true });
    return () => window.removeEventListener("research-ack", load);
  }, [src]);

  // Fuera del panel se muestra; dentro, se esconde (si ya estaba cargado).
  useEffect(() => {
    const api = window.Tawk_API;
    if (!api) return;
    if (hidden) api.hideWidget?.(); else api.showWidget?.();
  }, [hidden]);

  return null;
}
