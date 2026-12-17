import "server-only";
import { ionixSign, ionixVerify } from "./ionix-signature";

// Ionix Payments (Webpay/Transbank y transferencia Fintoc), kit de integración v1.
// Documentación: https://sandbox-zeleri.dev.ionix.cl/docs-integration (revisada el 2026-12-17).
// Credenciales que entrega soporte@ionixpayments.com: IONIX_TOKEN (JWT del comercio) e IONIX_SECRET (secreto de integridad).
// IONIX_SANDBOX=false usa producción; cualquier otro valor, el ambiente de pruebas (URL base que Ionix envió con las credenciales sandbox, 2026-12-17).

// IONIX_API_URL solo sirve para pruebas locales con un Ionix falso; en el sitio real se ignora.
const base = () => {
  const test = process.env.IONIX_API_URL?.trim();
  if (test && process.env.VERCEL_ENV !== "production") return test.replace(/\/$/, "");
  return process.env.IONIX_SANDBOX === "false" ? "https://api.service.zeleri.com" : "https://sandbox-ionixpayments.dev.ionix.cl/integration-kit";
};

function credentials() {
  const token = process.env.IONIX_TOKEN?.trim();
  const secret = process.env.IONIX_SECRET?.trim();
  if (!token || !secret) throw new Error("Faltan IONIX_TOKEN / IONIX_SECRET");
  return { token, secret };
}

type Envelope<T> = { code?: string; message?: string; data?: T; signature?: string };

// Ionix firma sus respuestas: una respuesta con firma inválida se descarta (las de error de token llegan sin firma).
async function read<T>(res: Response, secret: string, what: string): Promise<T> {
  const body = (await res.json().catch(() => ({}))) as Envelope<T>;
  if (!res.ok || !body.data) throw new Error(`Ionix (${what}) respondió ${res.status}: ${body.code ?? ""} ${body.message ?? ""}`.trim());
  if (!ionixVerify(body as Record<string, unknown>, body.signature, secret)) throw new Error(`Ionix (${what}): firma de la respuesta inválida`);
  return body.data;
}

export type IonixCheckout = { token: string; url: string; order_id: number; commerce_order?: string };

export async function createIonixCheckout(input: {
  orderId: string;
  amount: number;
  title: string;
  description: string;
  customer: { name: string; email: string };
  successUrl: string;
  failureUrl: string;
}) {
  const { token, secret } = credentials();
  const payload: Record<string, unknown> = {
    title: input.title.slice(0, 255),
    description: input.description.slice(0, 255),
    gateway_id: 0, // 0 = el comprador elige: tarjeta (Transbank) o transferencia (Fintoc)
    currency_id: 1, // CLP
    amount: Math.round(input.amount),
    customer: { name: input.customer.name.slice(0, 120), email: input.customer.email },
    success_url: input.successUrl,
    failure_url: input.failureUrl,
    commerce_order: input.orderId,
    commerce_reference: input.orderId,
  };
  payload.signature = ionixSign(payload, secret);
  const res = await fetch(`${base()}/v1/checkout/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const data = await read<IonixCheckout>(res, secret, "crear orden");
  if (!data.url) throw new Error("Ionix no devolvió la url de pago");
  return data;
}

export type IonixOrder = { id: number; status: string; amount: number; currency?: { code?: string }; commerce_order?: string };

export async function getIonixOrder(id: string | number) {
  const { token, secret } = credentials();
  const query: Record<string, string> = { id: String(id) }; // en el query string todo se firma como texto
  const params = new URLSearchParams({ ...query, signature: ionixSign(query, secret) });
  const res = await fetch(`${base()}/v1/orders/detail?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  return read<IonixOrder>(res, secret, "consultar orden");
}

export function verifyIonixWebhook(payload: Record<string, unknown>) {
  const { secret } = credentials();
  return ionixVerify(payload, payload.signature, secret);
}
