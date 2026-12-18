"use server";

import { randomInt } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { categories, formatCLP, slugify, toCategory, type Product, type Variant } from "@/lib/products";
import { decrementStock, deleteProduct, getProduct, moveVariant, releaseStock, setProductVisible, setVariants, upsertProduct } from "@/lib/catalog";
import { deleteOrder, getOrder, markPaid, markShipped, setOrderNote } from "@/lib/orders";
import { getSettings, saveSettings } from "@/lib/settings";
import { cleanOrderPrefix, courierSlots, defaultSettings } from "@/lib/config";
import { bluexDefault } from "@/lib/bluex";
import { sendTransferReminder, sendBackInStockEmails, sendOrderEmails, sendReviewReward, sendShippedEmail } from "@/lib/email";
import { deleteCoupon, describeCoupon, getCoupon, normalizeCode, saveCoupon, setCouponActive } from "@/lib/coupons";
import { deleteSeller, getSeller, saveSeller, sellerCode, setSellerActive } from "@/lib/sellers";
import { clearStockWatchers, deleteSubscriber, listSubscribers, stockWatchers } from "@/lib/subscribers";
import { claimReviewReward, deleteReview, listAllReviews, setReviewStatus, type ReviewStatus } from "@/lib/reviews";
import type { Settings } from "@/lib/config";
import { getPalette } from "@/lib/palettes";
import { getRegion, regiones } from "@/lib/comunas";
const rmComunas = getRegion("Metropolitana")?.comunas ?? [];
import { COPY, cleanTextos } from "@/lib/copy";
import { logAudit } from "@/lib/audit";
import { diffProduct, diffSettings, maskEmail, summarizeChanges } from "@/lib/audit-diff";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string, fallback = 0) => {
  const n = Number(String(f.get(k) ?? "").replace(/[^\d-]/g, ""));
  return Number.isFinite(n) && String(f.get(k) ?? "").trim() !== "" ? n : fallback;
};

function refreshStore() {
  revalidatePath("/", "layout");
}

// Sube la foto a Vercel Blob si está configurado; si no, usa la URL escrita a mano.
async function resolveImage(form: FormData, slug: string, current?: string) {
  const file = form.get("imagen");
  if (file instanceof File && file.size > 0) {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      throw new Error("Para subir fotos activa Blob en Vercel (Storage > Create Database > Blob) o pega un enlace.");
    }
    const { put } = await import("@vercel/blob");
    // Solo imágenes, hasta 5 MB; la extensión sale del tipo real del archivo, no de su nombre.
    const types: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif", "image/gif": "gif" };
    const ext = types[file.type];
    if (!ext) throw new Error("La foto debe ser JPG, PNG, WEBP, AVIF o GIF.");
    if (file.size > 5 * 1024 * 1024) throw new Error("La foto pesa más de 5 MB. Redúcela e inténtalo de nuevo.");
    const blob = await put(`productos/${slug}-${Date.now()}.${ext}`, file, { access: "public", contentType: file.type });
    return blob.url;
  }
  if (form.get("quitarImagen") === "on") return undefined;
  return str(form, "imageUrl") || current;
}

// Separa una presentación en un producto propio: copia todos los datos de la ficha (descripción, foto, CAS, etc.)
// con el nombre nuevo y le traspasa esa presentación tal cual (precio, stock y foto). El producto original queda
// con las demás presentaciones.
export async function splitVariant(form: FormData) {
  const actor = await requireAdmin();
  const slug = str(form, "slug");
  const variantId = str(form, "variantId");
  const name = str(form, "newName");
  const product = await getProduct(slug, { includeHidden: true });
  const variant = product?.variants.find((v) => v.id === variantId);
  if (!product || !variant || product.variants.length < 2 || !name) redirect(`/admin/productos/${encodeURIComponent(slug)}?separar=error`);
  const newSlug = slugify(name);
  if (!newSlug || (await getProduct(newSlug, { includeHidden: true }))) {
    redirect(`/admin/productos/${encodeURIComponent(slug)}?separar=existe&slug=${encodeURIComponent(newSlug)}`);
  }
  const { variants: _v, ...base } = product;
  await upsertProduct({ ...base, slug: newSlug, name, featured: false, imageUrl: variant.imageUrl ?? base.imageUrl, sort: base.sort + 1 });
  await moveVariant(variant.id, newSlug);
  await logAudit(actor, "producto.separar", {
    entity: "producto",
    entityId: newSlug,
    summary: `Separó «${variant.label}» de «${product.name}» en el producto nuevo «${name}»`,
  });
  refreshStore();
  redirect(`/admin/productos/${encodeURIComponent(newSlug)}?separado=1`);
}

export async function saveProduct(form: FormData) {
  const actor = await requireAdmin();
  const original = str(form, "originalSlug");
  const name = str(form, "name");
  if (!name) throw new Error("El nombre es obligatorio");
  const slug = original || slugify(str(form, "slug") || name);
  const category = toCategory(str(form, "category")) ?? categories[0];

  const product: Omit<Product, "variants"> = {
    slug,
    name,
    category,
    short: str(form, "short"),
    description: str(form, "description"),
    purity: str(form, "purity"),
    form: str(form, "form"),
    cas: str(form, "cas") || undefined,
    molecularWeight: str(form, "molecularWeight") || undefined,
    color: str(form, "color") || "#34d399",
    imageUrl: await resolveImage(form, slug, str(form, "currentImageUrl") || undefined),
    mechanism: str(form, "mechanism") || undefined,
    storage: str(form, "storage") || undefined,
    reconstitution: str(form, "reconstitution") || undefined,
    research: str(form, "research") || undefined,
    coaUrl: str(form, "coaUrl") || undefined,
    lot: str(form, "lot") || undefined,
    lotDate: /^\d{4}-\d{2}-\d{2}$/.test(str(form, "lotDate")) ? str(form, "lotDate") : undefined,
    featured: form.get("featured") === "on",
    visible: form.get("visible") === "on",
    sort: num(form, "sort", 0),
  };

  const ids = form.getAll("v_id").map(String);
  const labels = form.getAll("v_label").map(String);
  const prices = form.getAll("v_price").map(String);
  const compares = form.getAll("v_compare").map(String);
  const stocks = form.getAll("v_stock").map(String);
  const variants: Variant[] = [];
  for (let i = 0; i < labels.length; i++) {
    const label = labels[i].trim();
    if (!label) continue;
    // Precio vacío o 0 = "Precio por confirmar": la presentación se guarda y se ve, pero no se puede comprar.
    const price = Number(prices[i].replace(/[^\d]/g, "")) || 0;
    let id = ids[i]?.trim() || `${slug}-${slugify(label)}`;
    // Dos presentaciones con el mismo nombre no pueden compartir identificador (la segunda pisaría a la primera).
    for (let n = 2; variants.some((v) => v.id === id); n++) id = `${slug}-${slugify(label)}-${n}`;
    const stockRaw = (stocks[i] ?? "").trim();
    const compareRaw = Number((compares[i] ?? "").replace(/[^\d]/g, ""));
    variants.push({
      id,
      label,
      price,
      compareAt: Number.isFinite(compareRaw) && compareRaw > price ? compareRaw : null,
      stock: stockRaw === "" ? null : Math.max(0, Number(stockRaw) || 0),
    });
  }
  if (variants.length === 0) throw new Error("Agrega al menos una presentación");

  const before = original ? await getProduct(slug, { includeHidden: true }) : null;
  // Un producto nuevo no puede pisar a uno que ya existe con la misma dirección (perdería sus presentaciones).
  if (!original && (await getProduct(slug, { includeHidden: true }))) {
    redirect(`/admin/productos/nuevo?error=existe&slug=${encodeURIComponent(slug)}`);
  }
  await upsertProduct(product);
  await setVariants(slug, variants);

  const changes = diffProduct(before, product, variants);
  if (!before) {
    await logAudit(actor, "producto.crear", { entity: "producto", entityId: slug, summary: `Creó el producto «${name}» (${variants.length} ${variants.length === 1 ? "presentación" : "presentaciones"})`, details: changes });
  } else if (changes.length > 0) {
    await logAudit(actor, "producto.editar", { entity: "producto", entityId: slug, summary: `Editó «${name}»: ${summarizeChanges(changes, "")}`, details: changes });
  }

  // Si el producto estaba agotado y vuelve a tener stock, se avisa a quienes lo pidieron.
  const wasOut = Boolean(before && before.variants.length > 0 && before.variants.every((v) => v.stock === 0));
  if (wasOut && product.visible && variants.some((v) => v.stock !== 0)) {
    const watchers = await stockWatchers(slug);
    if (watchers.length > 0) {
      await sendBackInStockEmails({ name, slug }, watchers.map((w) => w.email), await getSettings());
      await clearStockWatchers(slug);
    }
  }
  refreshStore();
  redirect("/admin/productos");
}

export async function toggleProductVisible(slug: string, visible: boolean) {
  const actor = await requireAdmin();
  const p = await getProduct(slug, { includeHidden: true });
  await setProductVisible(slug, visible);
  await logAudit(actor, "producto.visibilidad", { entity: "producto", entityId: slug, summary: `${visible ? "Mostró" : "Ocultó"} «${p?.name ?? slug}» ${visible ? "en" : "de"} la tienda` });
  refreshStore();
}

export async function removeProduct(slug: string) {
  const actor = await requireAdmin();
  const p = await getProduct(slug, { includeHidden: true });
  await deleteProduct(slug);
  await logAudit(actor, "producto.borrar", {
    entity: "producto",
    entityId: slug,
    summary: `Borró el producto «${p?.name ?? slug}»${p ? ` (${p.variants.map((v) => `${v.label} ${formatCLP(v.price)}`).join(", ")})` : ""}`,
    details: p ? { name: p.name, variants: p.variants } : undefined,
  });
  refreshStore();
}

export async function shipOrder(form: FormData) {
  const actor = await requireAdmin();
  const id = str(form, "id");
  const tracking = str(form, "tracking");
  if (!tracking) throw new Error("Escribe el número de seguimiento");
  const order = await markShipped(id, tracking);
  if (order) {
    await logAudit(actor, "pedido.despachar", { entity: "pedido", entityId: id, summary: `Despachó el pedido ${id} (seguimiento ${tracking})` });
    await sendShippedEmail(order, await getSettings());
  }
  revalidatePath("/admin/pedidos");
}

export async function saveOrderNote(form: FormData) {
  const actor = await requireAdmin();
  const note = str(form, "note");
  const before = await getOrder(str(form, "id"));
  if (before && (before.note ?? "") !== note) {
    await setOrderNote(before.id, note);
    await logAudit(actor, "pedido.nota", { entity: "pedido", entityId: before.id, summary: `Cambió la nota interna del pedido ${before.id}`, details: { antes: before.note ?? "", despues: note } });
  }
  revalidatePath("/admin/pedidos");
}

// Solo se pueden borrar pedidos de prueba o que nunca se pagaron.
async function removeOne(actor: Awaited<ReturnType<typeof requireAdmin>>, id: string) {
  const order = await getOrder(id);
  if (!order) return false;
  const released = order.stockHeld && order.status === "pendiente";
  if (released) await releaseStock(order.items); // anular una transferencia devuelve el stock
  await deleteOrder(id);
  await logAudit(actor, "pedido.anular", {
    entity: "pedido",
    entityId: id,
    summary: `${released ? "Anuló" : "Eliminó"} el pedido ${id} (${order.status}, ${formatCLP(order.total)})${released ? " y devolvió el stock" : ""}`,
    details: { estado: order.status, total: order.total, items: order.items },
  });
  return true;
}

export async function removeOrder(id: string) {
  const actor = await requireAdmin();
  await removeOne(actor, id);
  revalidatePath("/admin/pedidos");
}

// Eliminar varios pedidos marcados en la lista (máximo 200 por vez).
export async function removeOrders(form: FormData) {
  const actor = await requireAdmin();
  const ids = [...new Set(form.getAll("ids").map(String))].slice(0, 200);
  let n = 0;
  for (const id of ids) {
    if (await removeOne(actor, id)) n++;
  }
  revalidatePath("/admin/pedidos");
  redirect(`/admin/pedidos?eliminados=${n}`);
}

export async function saveSettingsAction(form: FormData) {
  const actor = await requireAdmin();
  const before = await getSettings();
  const patch: Omit<Settings, "textos"> = {
    name: str(form, "name"),
    tagline: str(form, "tagline"),
    email: str(form, "email"),
    whatsapp: str(form, "whatsapp"),
    shippingCost: num(form, "shippingCost"),
    freeShippingFrom: num(form, "freeShippingFrom"),
    minOrder: num(form, "minOrder"),
    reviewRewardPct: Math.min(50, Math.max(0, num(form, "reviewRewardPct"))),
    shippingNote: str(form, "shippingNote"),
    shippingByRegion: Object.fromEntries(
      regiones.flatMap((r, i) => {
        const raw = str(form, `envio_${i}`).replace(/[^\d]/g, "");
        return raw ? [[r, Number(raw)]] : [];
      }),
    ),
    couriers: courierSlots.map((d) => ({
      ...d,
      name: str(form, `courier_${d.id}_name`).slice(0, 40) || d.name,
      note: str(form, `courier_${d.id}_note`).slice(0, 80),
      extra: Math.max(-100000, Math.min(100000, Number(str(form, `courier_${d.id}_extra`).replace(/[^\d-]/g, "")) || 0)),
      active: form.get(`courier_${d.id}_active`) === "on",
    })),
    bluex: {
      active: form.get("bluex_active") === "on",
      home: [0, 1, 2].map((i) => Math.min(200000, Number(str(form, `bluex_home_${i}`).replace(/[^\d]/g, "")) || bluexDefault.home[i])) as [number, number, number],
      point: [0, 1, 2].map((i) => Math.min(200000, Number(str(form, `bluex_point_${i}`).replace(/[^\d]/g, "")) || bluexDefault.point[i])) as [number, number, number],
      outside: form.getAll("bluex_outside").map(String).filter((c) => rmComunas.includes(c)),
    },
    trackingUrl: /^https:\/\//.test(str(form, "trackingUrl")) ? str(form, "trackingUrl").slice(0, 300) : "",
    palette: getPalette(str(form, "palette")).id,
    disclaimer: str(form, "disclaimer"),
    legalName: str(form, "legalName"),
    legalRut: str(form, "legalRut"),
    legalAddress: str(form, "legalAddress"),
    legalUpdated: str(form, "legalUpdated"),
    instagram: str(form, "instagram"),
    bankName: str(form, "bankName"),
    bankAccountType: str(form, "bankAccountType"),
    bankAccount: str(form, "bankAccount"),
    bankHolder: str(form, "bankHolder"),
    bankRut: str(form, "bankRut"),
    bankEmail: str(form, "bankEmail"),
    orderPrefix: cleanOrderPrefix(str(form, "orderPrefix")),
    terminos: String(form.get("terminos") ?? "").trim(),
    envios: String(form.get("envios") ?? "").trim(),
    privacidad: String(form.get("privacidad") ?? "").trim(),
  };
  await saveSettings(patch);
  const changes = diffSettings(before, { ...before, ...patch });
  if (changes.length > 0) await logAudit(actor, "ajustes.guardar", { entity: "ajustes", summary: `Cambió los ajustes: ${summarizeChanges(changes, "")}`, details: changes });
  refreshStore();
  redirect("/admin/ajustes?guardado=1");
}

// Vuelve a los textos legales sugeridos (útil si se guardaron versiones antiguas).
// Textos fijos del sitio: se guardan solo los que difieren del texto de fábrica.
export async function saveTextosAction(form: FormData) {
  const actor = await requireAdmin();
  const before = (await getSettings()).textos ?? {};
  const input: Record<string, string> = {};
  for (const key of Object.keys(COPY)) input[key] = String(form.get(key) ?? "");
  const next = cleanTextos(input);
  const changed = Object.keys(COPY).filter((k) => (before[k] ?? "") !== (next[k] ?? ""));
  if (changed.length > 0) {
    await saveSettings({ textos: next });
    const lines = changed.map((k) => `${COPY[k].label}: «${(before[k] ?? COPY[k].def).slice(0, 60)}» → «${(next[k] ?? COPY[k].def).slice(0, 60)}»`);
    await logAudit(actor, "textos.guardar", { entity: "ajustes", summary: `Cambió textos del sitio: ${summarizeChanges(lines, "")}`, details: lines });
  }
  refreshStore();
  redirect(`/admin/textos?guardado=${changed.length}`);
}

export async function resetTextosAction() {
  const actor = await requireAdmin();
  const before = (await getSettings()).textos ?? {};
  if (Object.keys(before).length > 0) {
    await saveSettings({ textos: {} });
    await logAudit(actor, "textos.restaurar", { entity: "ajustes", summary: `Restauró los ${Object.keys(before).length} textos del sitio a los originales`, details: before });
  }
  refreshStore();
  redirect("/admin/textos?guardado=todos");
}

export async function resetLegalAction() {
  const actor = await requireAdmin();
  await saveSettings({ terminos: defaultSettings.terminos, envios: defaultSettings.envios, privacidad: defaultSettings.privacidad });
  await logAudit(actor, "ajustes.restaurar_textos", { entity: "ajustes", summary: "Restauró los términos, envíos y privacidad a los textos sugeridos" });
  refreshStore();
  redirect("/admin/ajustes?guardado=1");
}

// Pedido por transferencia: al ver el abono se confirma aquí. Descuenta stock y envía la confirmación al cliente.
export async function confirmTransfer(form: FormData) {
  const actor = await requireAdmin();
  const paid = await markPaid(str(form, "id"), "transferencia");
  if (paid) {
    await logAudit(actor, "pedido.confirmar_pago", { entity: "pedido", entityId: paid.id, summary: `Confirmó el pago por transferencia del pedido ${paid.id} (${formatCLP(paid.total)})` });
    if (!paid.stockHeld) await decrementStock(paid.items); // si estaba reservado, ya se descontó al crear el pedido
    await sendOrderEmails(paid, await getSettings());
  }
  refreshStore();
  revalidatePath("/admin/pedidos");
}

export async function saveCouponAction(form: FormData) {
  const actor = await requireAdmin();
  const code = normalizeCode(str(form, "code"));
  if (!code) throw new Error("Escribe un código (letras y números)");
  const kind = str(form, "kind") === "monto" ? "monto" : "porcentaje";
  const value = num(form, "value");
  if (value <= 0 || (kind === "porcentaje" && value > 100)) throw new Error("El valor del cupón no es válido");
  const existing = await getCoupon(code);
  const next = {
    code,
    kind,
    value,
    minSubtotal: Math.max(0, num(form, "minSubtotal")),
    maxUses: str(form, "maxUses") ? Math.max(1, num(form, "maxUses")) : null,
    expiresAt: /^\d{4}-\d{2}-\d{2}$/.test(str(form, "expiresAt")) ? str(form, "expiresAt") : null,
    active: true,
  } as const;
  await saveCoupon(next);
  await logAudit(actor, "cupon.guardar", {
    entity: "cupon",
    entityId: code,
    summary: `${existing ? "Editó" : "Creó"} el cupón ${code}: ${kind === "monto" ? formatCLP(value) : `${value} %`}${next.minSubtotal ? `, compra mínima ${formatCLP(next.minSubtotal)}` : ""}${next.maxUses ? `, máximo ${next.maxUses} usos` : ""}${next.expiresAt ? `, vence ${next.expiresAt}` : ""}`,
    details: { antes: existing ? describeCoupon(existing) : null, despues: next },
  });
  revalidatePath("/admin/cupones");
  redirect("/admin/cupones?guardado=1");
}

export async function toggleCoupon(code: string, active: boolean) {
  const actor = await requireAdmin();
  await setCouponActive(code, active);
  await logAudit(actor, "cupon.estado", { entity: "cupon", entityId: code, summary: `${active ? "Activó" : "Desactivó"} el cupón ${code}` });
  revalidatePath("/admin/cupones");
}

export async function removeCoupon(code: string) {
  const actor = await requireAdmin();
  await deleteCoupon(code);
  await logAudit(actor, "cupon.borrar", { entity: "cupon", entityId: code, summary: `Borró el cupón ${code}` });
  revalidatePath("/admin/cupones");
}

export async function removeSubscriber(id: number) {
  const actor = await requireAdmin();
  const sub = (await listSubscribers()).find((x) => x.id === id);
  await deleteSubscriber(id);
  await logAudit(actor, "suscriptor.borrar", { entity: "suscriptor", entityId: String(id), summary: `Borró al suscriptor ${sub ? maskEmail(sub.email) : `#${id}`}` });
  revalidatePath("/admin/suscriptores");
}

export async function setReviewStatusAction(id: number, status: ReviewStatus) {
  const actor = await requireAdmin();
  const r = (await listAllReviews()).find((x) => x.id === id);
  await setReviewStatus(id, status);
  await logAudit(actor, "resena.estado", { entity: "resena", entityId: String(id), summary: `Reseña de ${r?.name ?? `#${id}`} (${r?.productSlug ?? "producto"}): pasó a «${status}»` });
  if (r && status === "publicada") await rewardReview(r.id, r.orderId, r.productSlug, actor);
  refreshStore();
  revalidatePath("/admin/resenas");
}

// Premio por reseña publicada: cupón de un solo uso (por el % de Ajustes) enviado al correo del pedido.
// Se entrega una sola vez por reseña aunque se oculte y se vuelva a publicar.
async function rewardReview(id: number, orderId: string, productSlug: string, actor: Awaited<ReturnType<typeof requireAdmin>>) {
  const settings = await getSettings();
  const pct = settings.reviewRewardPct;
  if (!(pct > 0)) return;
  const order = await getOrder(orderId);
  if (!order?.customer.email) return;
  // Código de un solo uso: la parte al azar sale de un generador seguro (no de Math.random) para que no pueda adivinarse.
  const code = `GRACIAS-${randomInt(36 ** 8).toString(36).toUpperCase().padStart(8, "0")}`;
  if (!(await claimReviewReward(id, code))) return;
  const expires = new Date(Date.now() + 90 * 86_400_000).toLocaleDateString("en-CA", { timeZone: "America/Santiago" });
  await saveCoupon({ code, kind: "porcentaje", value: pct, minSubtotal: 0, maxUses: 1, expiresAt: expires, active: true });
  const product = await getProduct(productSlug, { includeHidden: true });
  await sendReviewReward(order.customer.email, code, pct, expires, product?.name ?? productSlug, settings);
  await logAudit(actor, "cupon.guardar", { entity: "cupon", entityId: code, summary: `Cupón ${code} (${pct}%) por la reseña #${id} del pedido ${orderId}` });
  revalidatePath("/admin/cupones");
}

export async function removeReview(id: number) {
  const actor = await requireAdmin();
  const r = (await listAllReviews()).find((x) => x.id === id);
  await deleteReview(id);
  await logAudit(actor, "resena.borrar", { entity: "resena", entityId: String(id), summary: `Borró la reseña de ${r?.name ?? `#${id}`} (${r?.productSlug ?? "producto"})`, details: r ? { rating: r.rating, body: r.body } : undefined });
  refreshStore();
  revalidatePath("/admin/resenas");
}

export async function saveSellerAction(form: FormData) {
  const actor = await requireAdmin();
  const code = sellerCode(str(form, "code")).slice(0, 30);
  const name = str(form, "name").slice(0, 80);
  const pct = num(form, "pct");
  if (!code) throw new Error("Escribe un código (letras y números)");
  if (!name) throw new Error("Escribe el nombre del vendedor");
  if (!(pct >= 0 && pct <= 50)) throw new Error("La comisión debe estar entre 0 y 50 %");
  const existing = await getSeller(code);
  await saveSeller({ code, name, pct: Math.round(pct), active: existing?.active ?? true });
  await logAudit(actor, "vendedor.guardar", {
    entity: "vendedor",
    entityId: code,
    summary: `${existing ? "Editó" : "Creó"} el vendedor ${code} (${name}), comisión ${Math.round(pct)} %`,
    details: { antes: existing, despues: { code, name, pct: Math.round(pct) } },
  });
  revalidatePath("/admin/vendedores");
  redirect("/admin/vendedores?guardado=1");
}

export async function toggleSeller(code: string, active: boolean) {
  const actor = await requireAdmin();
  await setSellerActive(code, active);
  await logAudit(actor, "vendedor.estado", { entity: "vendedor", entityId: code, summary: `${active ? "Activó" : "Desactivó"} el vendedor ${code}` });
  revalidatePath("/admin/vendedores");
}

export async function removeSeller(code: string) {
  const actor = await requireAdmin();
  await deleteSeller(code);
  await logAudit(actor, "vendedor.borrar", { entity: "vendedor", entityId: code, summary: `Borró el vendedor ${code}` });
  revalidatePath("/admin/vendedores");
}

export async function remindTransfer(id: string) {
  const actor = await requireAdmin();
  const order = await getOrder(id);
  if (!order || order.status !== "pendiente" || order.paymentMethod !== "transferencia") redirect("/admin/pedidos");
  const ok = await sendTransferReminder(order, await getSettings());
  if (ok) await logAudit(actor, "pedido.recordatorio", { entity: "pedido", entityId: id, summary: `Envió un recordatorio de transferencia del pedido ${id}` });
  redirect(`/admin/pedidos?recordatorio=${ok ? "ok" : "error"}&orden=${encodeURIComponent(id)}`);
}
