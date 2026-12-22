import { NextResponse } from "next/server";
import { findVariant } from "@/lib/catalog";
import { transaction } from "@/lib/db";
import { OutOfStock, reserveForOrder } from "@/lib/inventory";
import { failPayment, ORDER_COOKIE, ORDER_COOKIE_AGE, orderCookie, settlePaid } from "@/lib/order-flow";
import { getSettings } from "@/lib/settings";
import { cardProviderName, getPaymentProvider } from "@/lib/payments";
import { isValidRut } from "@/lib/rut";
import { createOrderUnique, setPaymentRef, setStockHeld, type Order, type OrderItem } from "@/lib/orders";
import { sendTransferEmails } from "@/lib/email";
import { applyCoupon, redeemCoupon } from "@/lib/coupons";
import { activeCouriers, cleanOrderPrefix, courierCost, hasBankData } from "@/lib/config";
import { activeSeller, commissionFor } from "@/lib/sellers";
import { getRegion } from "@/lib/comunas";
import { formatCLP } from "@/lib/products";
import { isEmail, isPhone, isRecord, text } from "@/lib/validate";
import { tooManyRequests } from "@/lib/rate-limit";

const MAX_QTY = 99; // unidades por presentación
const MAX_LINES = 30; // presentaciones distintas por pedido

class CouponSpent extends Error {}

// Respuesta de un pedido creado: deja en este navegador el permiso para ver su resumen (ver order-flow.ts).
function created(order: Order, redirectUrl: string) {
  const res = NextResponse.json({ orderId: order.id, redirectUrl });
  res.cookies.set(ORDER_COOKIE, orderCookie(order), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/orders", maxAge: ORDER_COOKIE_AGE });
  return res;
}

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  if (tooManyRequests(req, "checkout", 20, 60_000)) return bad("Demasiados intentos. Espera un minuto e inténtalo de nuevo.", 429);
  const body: unknown = await req.json().catch(() => null);
  if (!isRecord(body)) return bad("Solicitud inválida");
  const settings = await getSettings();

  if (!Array.isArray(body.lines) || body.lines.length === 0) return bad("El carrito está vacío");
  if (!isRecord(body.customer)) return bad("Datos de contacto incompletos");
  const c = body.customer;
  if (!c.researchAck) return bad("Debes aceptar el uso exclusivo para investigación");

  // Datos del cliente: texto con largo máximo, correo y teléfono con formato, región y comuna oficiales.
  const name = text(c.name, 120);
  const email = text(c.email, 254);
  const phone = text(c.phone, 30);
  const rut = text(c.rut, 14);
  const address = text(c.address, 200);
  const region = text(c.region, 60);
  const comuna = text(c.comuna, 60);
  const reference = text(c.reference ?? "", 200);
  if (!name || name.length < 2 || !address || address.length < 3 || !region || !comuna || !rut || reference === null || !email || !phone) {
    return bad("Datos de contacto incompletos");
  }
  if (!isValidRut(rut)) return bad("RUT no válido: revisa el dígito verificador (el número o la K después del guion).");
  if (!isEmail(email)) return bad("Escribe un correo válido (por ejemplo, nombre@correo.cl).");
  if (!isPhone(phone)) return bad("Escribe un teléfono válido (por ejemplo, +56 9 1234 5678).");
  const reg = getRegion(region);
  if (!reg || !reg.comunas.includes(comuna)) return bad("Elige una región y una comuna de la lista.");

  // Método de envío: obligatorio si la tienda ofrece opciones; el precio lo calcula el servidor.
  const couriers = activeCouriers(settings);
  const courier = couriers.find((x) => x.id === c.courier);
  if (couriers.length > 0 && !courier) return bad("Elige cómo quieres recibir tu pedido.");
  const branch = courier?.pickup ? text(c.branch ?? "", 120) : "";
  if (courier?.pickup && !branch) return bad("Escribe en qué sucursal retiras tu pedido.");

  // Medio de pago: transferencia (si hay datos bancarios) o tarjeta (si hay pasarela configurada).
  const method = c.paymentMethod === "transferencia" ? "transferencia" : "tarjeta";
  if (method === "transferencia" && !hasBankData(settings)) return bad("El pago por transferencia no está habilitado");
  if (method === "tarjeta" && !cardProviderName()) return bad("El pago con tarjeta aún no está habilitado. Elige otro medio de pago.");

  // Las líneas se unen por presentación (una misma presentación repetida no salta el tope ni el stock) y los
  // precios se recalculan en el servidor; nunca se confía en montos del navegador.
  const wanted = new Map<string, number>();
  for (const raw of body.lines) {
    if (!isRecord(raw) || typeof raw.variantId !== "string") return bad("Producto inválido en el carrito");
    const qty = Math.floor(Number(raw.qty));
    if (!(qty >= 1 && qty <= MAX_QTY)) return bad("Producto inválido en el carrito");
    wanted.set(raw.variantId, (wanted.get(raw.variantId) ?? 0) + qty);
  }
  if (wanted.size > MAX_LINES) return bad("El pedido tiene demasiados productos distintos. Divídelo en dos.");

  let subtotal = 0;
  const items: OrderItem[] = [];
  for (const [variantId, qty] of wanted) {
    const found = await findVariant(variantId);
    if (!found) return bad("Producto inválido en el carrito");
    if (qty > MAX_QTY) return bad(`${found.product.name} ${found.variant.label}: el máximo es ${MAX_QTY} unidades por pedido`);
    if (found.variant.price <= 0) return bad(`${found.product.name} ${found.variant.label}: precio por confirmar, todavía no se puede comprar`, 409);
    if (found.variant.stock != null && found.variant.stock < qty) {
      return bad(`${found.product.name} ${found.variant.label}: ${found.variant.stock === 0 ? "agotado" : `solo quedan ${found.variant.stock}`}`, 409);
    }
    subtotal += found.variant.price * qty;
    items.push({ variantId, name: `${found.product.name} ${found.variant.label}`, qty, unitPrice: found.variant.price });
  }

  if (settings.minOrder > 0 && subtotal < settings.minOrder) return bad(`La compra mínima es de ${formatCLP(settings.minOrder)} en productos.`);

  // Cupón: se vuelve a validar aquí con el subtotal real.
  let discount = 0;
  let coupon: string | null = null;
  const couponInput = text(c.coupon ?? "", 40);
  if (couponInput === null) return bad("Ese cupón no existe o ya no está activo.");
  if (couponInput) {
    const r = await applyCoupon(couponInput, subtotal);
    if (!r.ok) return bad(r.reason);
    discount = r.discount;
    coupon = r.coupon.code;
  }
  const afterDiscount = subtotal - discount;

  // Código de vendedor (opcional): debe existir y estar activo; la comisión se fija ahora sobre los productos.
  const refInput = text(c.referral ?? "", 40);
  if (refInput === null) return bad("Ese código de vendedor no existe. Revísalo o déjalo vacío.");
  const seller = refInput ? await activeSeller(refInput) : null;
  if (refInput && !seller) return bad("Ese código de vendedor no existe. Revísalo o déjalo vacío.");
  const shipping = courierCost(settings, courier, reg?.name, afterDiscount, comuna);

  const lat = Number(c.lat);
  const lng = Number(c.lng);
  const hasPoint = c.lat !== "" && c.lng !== "" && c.lat != null && c.lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  // Pedido, cupón y reserva de stock se guardan juntos: si algo no alcanza, no queda nada a medias. El cupón se canjea
  // y el stock se reserva de forma atómica (el último uso o la última unidad no pueden venderse dos veces). Con tarjeta
  // el stock se descuenta al confirmarse el pago.
  let order: Order;
  try {
    order = await transaction(async () => {
      const o = await createOrderUnique(cleanOrderPrefix(settings.orderPrefix), {
        customer: {
          name,
          email,
          phone,
          rut,
          address,
          region,
          comuna,
          ...(reference ? { reference } : {}),
          ...(courier ? { courier: courier.name } : {}),
          ...(branch ? { branch } : {}),
          ...(hasPoint ? { lat, lng } : {}),
        },
        items,
        subtotal,
        discount,
        coupon,
        referral: seller?.code ?? null,
        commission: seller ? commissionFor(seller.pct, afterDiscount) : 0,
        shipping,
        total: afterDiscount + shipping,
        paymentMethod: method,
      });
      if (coupon && !(await redeemCoupon(coupon))) throw new CouponSpent();
      if (method === "transferencia") {
        await reserveForOrder(items, o.id);
        await setStockHeld(o.id, true);
      }
      return o;
    });
  } catch (err) {
    if (err instanceof OutOfStock) return bad(`${items.find((i) => i.variantId === err.variantId)?.name ?? "Un producto"}: ya no queda stock suficiente`, 409);
    if (err instanceof CouponSpent) return bad("Ese cupón alcanzó su límite de usos.");
    console.error(err);
    return bad("No pudimos crear tu pedido. Intenta nuevamente.", 500);
  }

  if (method === "transferencia") {
    await sendTransferEmails(order, settings);
    return created(order, `/checkout/exito?orden=${order.id}&pago=transferencia`);
  }

  try {
    const { redirectUrl, ref } = await getPaymentProvider().createPayment({
      orderId: order.id,
      amount: order.total,
      description: `Pedido ${order.id} · ${settings.name}`,
      storeName: settings.name,
      items: order.items.map((i) => ({ name: i.name, qty: i.qty })),
      customer: { name: order.customer.name, email: order.customer.email, rut: order.customer.rut },
    });
    if (ref) await setPaymentRef(order.id, ref);

    // En modo de prueba no hay pasarela que avise: se confirma el pago aquí mismo.
    if (cardProviderName() === "mock") await settlePaid(order.id, "modo-prueba");

    return created(order, redirectUrl);
  } catch (err) {
    console.error(err);
    // El pago no llegó a iniciarse: el pedido queda como fallido y el cupón se devuelve.
    await failPayment(order.id, null);
    return bad("No pudimos iniciar el pago. Intenta nuevamente.", 502);
  }
}
