// Situación regulatoria de cada producto. La define el equipo en Panel › Productos, con el respaldo que la justifica:
// la tienda no puede verificarla por su cuenta, y la leyenda «solo para investigación» no reemplaza una autorización.
export const regulatoryStatuses = ["pendiente", "incompleta", "revision", "autorizada", "suspendida"] as const;
export type RegulatoryStatus = (typeof regulatoryStatuses)[number];

export const regulatoryLabel: Record<RegulatoryStatus, string> = {
  pendiente: "Pendiente de revisión",
  incompleta: "Documentación incompleta",
  revision: "En revisión",
  autorizada: "Comercialización autorizada",
  suspendida: "Comercialización suspendida",
};

export const toRegulatoryStatus = (v: unknown): RegulatoryStatus =>
  (regulatoryStatuses as readonly unknown[]).includes(v) ? (v as RegulatoryStatus) : "pendiente";

// ¿Se debe sacar de la venta? «Suspendida» siempre; con la regla «solo autorizados» de Inventario, todo lo demás también.
export const isBlocked = (status: RegulatoryStatus, onlyAuthorized: boolean) =>
  status === "suspendida" || (onlyAuthorized && status !== "autorizada");
