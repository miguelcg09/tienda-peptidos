import { NextResponse, type NextRequest } from "next/server";
import { getOrder } from "@/lib/orders";
import { refreshFromIonix } from "@/lib/ionix-status";
import { getProduct, productSlugsForVariants } from "@/lib/catalog";
import { reviewedSlugs } from "@/lib/reviews";
import { tooManyRequests } from "@/lib/rate-limit";
import { cookieMatches, ORDER_COOKIE } from "@/lib/order-flow";
import { isRecord, text } from "@/lib/validate";

// Consulta de un pedido. El número solo no basta: hay que ser el navegador que lo creó (cookie del checkout, resumen)
// o mandar el correo de la compra (seguimiento completo). En cualquier otro caso la respuesta es la misma que para un
// número que no existe, así nadie puede averiguar qué pedidos hay.
type Ctx = { params: Promise<{ id: string }> };
export const GET = (req: NextRequest, ctx: Ctx) => respond(req, ctx, null);
// El correo viaja en el cuerpo, no en la dirección, para que no quede en registros ni historiales.
export async function POST(req: NextRequest, ctx: Ctx) {
  const body: unknown = await req.json().catch(() => null);
  return respond(req, ctx, isRecord(body) ? text(body.email, 254) : null);
}

const notFound = () => NextResponse.json({ error: "Pedido no encontrado" }, { status: 404, headers: { "Cache-Control": "no-store" } });

async function respond(req: NextRequest, { params }: Ctx, email: string | null) {
  // Frena que alguien pruebe números de pedido o correos a ritmo de máquina (la página de éxito consulta cada 3 s mientras se confirma el pago: ~20 por minuto por comprador).
  if (tooManyRequests(req, "pedido", 90, 60_000)) {
    return NextResponse.json({ error: "Demasiados intentos. Espera un minuto e inténtalo de nuevo." }, { status: 429, headers: { "Cache-Control": "no-store" } });
  }
  const { id } = await params;
  // Un número de pedido real es corto y sin caracteres de control.
  const clean = id.trim().toUpperCase();
  if (clean.length > 40 || /[\u0000-\u001f]/.test(clean)) return notFound();
  const found = await getOrder(clean);
  if (!found) return notFound();
  const verified = Boolean(email) && email!.toLowerCase() === found.customer.email.toLowerCase();
  if (!verified && !cookieMatches(found, req.cookies.get(ORDER_COOKIE)?.value)) return notFound();
  // Si el pago fue con Ionix y su aviso aún no llega, se le pregunta directamente.
  const order = await refreshFromIonix(found);

  // Con el pedido despachado, se informa qué productos puede reseñar el comprador.
  let reviewable: { slug: string; name: string; done: boolean }[] | undefined;
  if (verified && order.status === "despachado") {
    const map = await productSlugsForVariants(order.items.map((i) => i.variantId));
    const slugs = [...new Set(order.items.map((i) => map[i.variantId]).filter(Boolean))];
    const done = new Set(await reviewedSlugs(order.id));
    reviewable = [];
    for (const slug of slugs) {
      const p = await getProduct(slug, { includeHidden: true });
      if (p) reviewable.push({ slug, name: p.name, done: done.has(slug) });
    }
  }

  return NextResponse.json({
    id: order.id,
    status: order.status,
    items: order.items,
    discount: order.discount,
    shipping: order.shipping,
    total: order.total,
    paymentMethod: order.paymentMethod,
    emailHint: order.customer.email.replace(/^(.).+(@.+)$/, "$1***$2"),
    createdAt: order.createdAt,
    ...(verified
      ? {
          verified: true,
          paidAt: order.paidAt,
          shippedAt: order.shippedAt,
          tracking: order.tracking,
          name: order.customer.name.split(" ")[0],
          destination: `${order.customer.comuna}, ${order.customer.region}`,
          ...(reviewable ? { reviewable } : {}),
        }
      : { verified: false }),
  }, { headers: { "Cache-Control": "no-store" } });
}
