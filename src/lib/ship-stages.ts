// Etapas del envío después de "despachado" (las marca la tienda a mano según el seguimiento del courier).
export type ShipStage = "transito" | "reparto" | "entregado";
export const SHIP_STAGES: { id: ShipStage; label: string; customer: string }[] = [
  { id: "transito", label: "En tránsito", customer: "Tu pedido va en camino a tu ciudad." },
  { id: "reparto", label: "En reparto", customer: "Tu pedido salió a reparto: llega hoy." },
  { id: "entregado", label: "Entregado", customer: "Tu pedido fue entregado." },
];
export type ShipEvent = { stage: ShipStage; at: string };
