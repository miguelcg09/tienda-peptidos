"use client";

import { useState } from "react";

// Campo de PDF: avisa antes de enviar si el archivo no sirve (el servidor lo vuelve a comprobar).
export function PdfField({ maxMb, label }: { maxMb: number; label: string }) {
  const [error, setError] = useState("");
  return (
    <label className="block text-sm">
      {label}
      <input
        name="archivo"
        type="file"
        accept="application/pdf,.pdf"
        aria-describedby={error ? "archivo-error" : undefined}
        aria-invalid={error ? true : undefined}
        className="field"
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          const bad = !f ? "" : f.size > maxMb * 1024 * 1024 ? `El PDF pesa más de ${maxMb} MB. Elige uno más liviano.` : f.type && f.type !== "application/pdf" ? "El archivo debe ser un PDF." : "";
          e.currentTarget.setCustomValidity(bad);
          setError(bad);
        }}
      />
      {error && <span id="archivo-error" role="alert" className="mt-1 block text-red-800">{error}</span>}
    </label>
  );
}
