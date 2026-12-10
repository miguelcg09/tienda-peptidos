"use client";

import { useEffect } from "react";

// Enlace de vendedor: si la visita llega con ?ref=CÓDIGO, se guarda 30 días y el checkout lo trae escrito.
export const REF_KEY = "ref-code";
const DAYS = 30;

export function readRef(): string {
  try {
    const raw = JSON.parse(localStorage.getItem(REF_KEY) ?? "null") as { code: string; until: number } | null;
    return raw && raw.until > Date.now() ? raw.code : "";
  } catch {
    return "";
  }
}

export function RefCapture() {
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("ref")?.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 40);
    if (code) {
      try { localStorage.setItem(REF_KEY, JSON.stringify({ code, until: Date.now() + DAYS * 86400_000 })); } catch { /* sin almacenamiento */ }
    }
  }, []);
  return null;
}
