import { createHmac, timingSafeEqual } from "node:crypto";

// Firma de Ionix Payments (HMAC-SHA256 en hex). Copia fiel de su implementación de referencia en JavaScript
// (docs-integration › Información General › Implementaciones de referencia de la firma): cada clave de primer
// nivel, ordenada por bytes UTF-8, seguida de su valor en JSON compacto con claves ordenadas; sin "signature".
const encoder = new TextEncoder();

function compareBytes(a: string, b: string) {
  const x = encoder.encode(a);
  const y = encoder.encode(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] - y[i];
  return x.length - y.length;
}

// String JSON sin escapar <, > ni &; U+2028 y U+2029 sí se escapan.
const quote = (text: string) => JSON.stringify(text).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

function canonical(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "string") return quote(value);
  if (typeof value === "number") return Object.is(value, -0) ? "-0" : JSON.stringify(value);
  if (typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const fields = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort(compareBytes)
    .map((k) => `${quote(k)}:${canonical(obj[k])}`);
  return `{${fields.join(",")}}`;
}

export function signatureMessage(payload: Record<string, unknown>) {
  return Object.keys(payload)
    .filter((k) => k !== "signature" && payload[k] !== undefined)
    .sort(compareBytes)
    .map((k) => k + canonical(payload[k]))
    .join("")
    .replace(/\n/g, "");
}

export function ionixSign(payload: Record<string, unknown>, secret: string) {
  if (!secret) throw new Error("Falta el secreto de integridad de Ionix");
  return createHmac("sha256", secret).update(signatureMessage(payload)).digest("hex");
}

export function ionixVerify(payload: Record<string, unknown>, signature: unknown, secret: string) {
  if (typeof signature !== "string" || !/^([0-9a-f]{2})+$/i.test(signature)) return false;
  const expected = Buffer.from(ionixSign(payload, secret), "hex");
  const received = Buffer.from(signature, "hex");
  return expected.length === received.length && timingSafeEqual(expected, received);
}
