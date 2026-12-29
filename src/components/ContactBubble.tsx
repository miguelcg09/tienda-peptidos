"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useStore } from "./CartProvider";
import { whatsappLink } from "@/lib/whatsapp";
import { TAWK_LINK, tawkSrc } from "@/lib/chat";

type TawkApi = {
  customStyle?: unknown;
  onLoad?: () => void;
  onChatMinimized?: () => void;
  hideWidget?: () => void;
  showWidget?: () => void;
  maximize?: () => void;
};
declare global { interface Window { Tawk_API?: TawkApi; Tawk_LoadStart?: Date } }

// Una sola burbuja de contacto: al tocarla ofrece "Chat en vivo" (Tawk.to) y "WhatsApp" (número de Ajustes, sin mostrarlo).
// La burbuja propia de Tawk.to queda escondida y solo se abre su ventana al elegir el chat.
// Tawk.to se carga con la primera interacción de la persona (tocar, hacer clic, teclear o desplazarse), igual para
// todos, para no frenar la primera carga de la página. No aparece en el panel.
// En celular va a la izquierda para no tapar el botón flotante "Agregar" de la ficha.
export function ContactBubble() {
  const { settings } = useStore();
  const path = usePathname();
  const wa = whatsappLink(settings.whatsapp, `Hola ${settings.name}, tengo una consulta.`);
  const src = tawkSrc();
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const hidden = path.startsWith("/admin");

  useEffect(() => {
    if (!src || hidden) return;
    const load = () => {
      if (document.getElementById("tawk-script")) return;
      const api: TawkApi = (window.Tawk_API = window.Tawk_API || {});
      api.onLoad = () => { api.hideWidget?.(); setReady(true); };
      api.onChatMinimized = () => api.hideWidget?.();
      window.Tawk_LoadStart = new Date();
      const s = document.createElement("script");
      s.id = "tawk-script";
      s.async = true;
      s.src = src;
      s.charset = "UTF-8";
      s.setAttribute("crossorigin", "*");
      document.body.appendChild(s);
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    const first = () => { stop(); load(); };
    const stop = () => events.forEach((e) => window.removeEventListener(e, first));
    events.forEach((e) => window.addEventListener(e, first, { once: true, passive: true }));
    return stop;
  }, [src, hidden]);

  // Cerrar el menú al tocar fuera o con Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  if (hidden || (!src && !wa)) return null;

  const openChat = () => {
    setOpen(false);
    const api = window.Tawk_API;
    // Si el widget no alcanzó a cargar (bloqueador, red lenta), abre el chat de Tawk.to en otra pestaña.
    if (!ready || !api?.maximize) { window.open(TAWK_LINK, "_blank", "noopener"); return; }
    api.showWidget?.();
    api.maximize();
  };

  const chatIcon = (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-5A8 8 0 1 1 21 12Z" />
    </svg>
  );
  const waIcon = (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden className="shrink-0">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 1.8a8.2 8.2 0 1 1-4.2 15.3l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 0 1 12 3.8Zm-3.1 4.4c-.2 0-.5 0-.7.3-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.2 5 4.4 2.5 1 3 .8 3.5.7.5 0 1.7-.7 2-1.4.2-.7.2-1.2.1-1.4l-.5-.3-1.9-.9c-.3-.1-.5-.2-.7.2l-.9 1.1c-.2.2-.3.2-.6.1a6.8 6.8 0 0 1-3.4-3c-.3-.4 0-.6.2-.8l.4-.5.3-.5V11l-.8-2.1c-.2-.5-.4-.5-.6-.5h-.6Z" />
    </svg>
  );
  const pos = "fixed bottom-5 left-4 z-40 lg:left-auto lg:right-5 print:hidden";

  // Solo WhatsApp (sin chat configurado): la burbuja abre WhatsApp directo.
  if (!src) {
    return (
      <aside aria-label="Contacto" className={pos}>
        <a href={wa} target="_blank" rel="noreferrer" data-testid="whatsapp-flotante" className="grid h-14 w-14 place-items-center rounded-full bg-[#25D366] text-[#06301a] shadow-lg transition hover:scale-105">
          {waIcon}<span className="sr-only">Escríbenos por WhatsApp</span>
        </a>
      </aside>
    );
  }

  return (
    <aside aria-label="Contacto" className={pos}>
      <div ref={box} className="relative flex flex-col items-start lg:items-end">
        {open && (
          <div id="menu-contacto" className="animate-fade mb-3 w-64 overflow-hidden rounded-2xl border bg-surface text-fg shadow-2xl">
            <p className="border-b px-4 py-3 text-sm font-semibold">¿Cómo te ayudamos?<span className="block text-xs font-normal text-muted">Envíos, pagos y pedidos</span></p>
            <button type="button" onClick={openChat} className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium hover:bg-surface-2">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--brand-petroleo)] text-white">{chatIcon}</span>
              <span>Chat en vivo<span className="block text-xs font-normal text-muted">{ready ? "Te respondemos aquí" : "Cargando…"}</span></span>
            </button>
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" data-testid="whatsapp-flotante" onClick={() => setOpen(false)} className="flex items-center gap-3 border-t px-4 py-3 text-sm font-medium hover:bg-surface-2">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[#25D366] text-[#06301a]">{waIcon}</span>
                <span>WhatsApp<span className="block text-xs font-normal text-muted">Abre tu app de WhatsApp</span></span>
              </a>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={() => (wa ? setOpen((o) => !o) : openChat())}
          aria-expanded={wa ? open : undefined}
          aria-controls={wa ? "menu-contacto" : undefined}
          data-testid="burbuja-contacto"
          className="grid h-14 w-14 place-items-center rounded-full bg-[var(--brand-petroleo)] text-white shadow-[0_10px_30px_-8px_rgb(15_76_92/0.6)] ring-2 ring-white transition hover:scale-105"
        >
          {open ? (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
          ) : chatIcon}
          <span className="sr-only">{open ? "Cerrar contacto" : "Contacto: chat en vivo o WhatsApp"}</span>
        </button>
      </div>
    </aside>
  );
}
