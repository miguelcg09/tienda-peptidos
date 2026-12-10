import type { Metadata } from "next";
import { Calculadora } from "@/components/Calculadora";

export const metadata: Metadata = {
  title: "Calculadora de reconstitución",
  description: "Calcula la concentración de un vial liofilizado y el volumen de una alícuota de laboratorio según los mg y el diluyente.",
  alternates: { canonical: "/calculadora" },
};

export default function Page() {
  return (
    <div className="animate-fade mx-auto max-w-5xl px-4 py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-accent">Herramienta</p>
      <h1 className="t-page mt-2">Calculadora de reconstitución</h1>
      <p className="mt-4 text-muted">
        En tres pasos: elige tu vial, cuánta agua bacteriostática le agregas y cuánto necesitas medir. Te mostramos la concentración, cuánto volumen medir y cómo se ve en la escala.
      </p>
      <Calculadora />
    </div>
  );
}
