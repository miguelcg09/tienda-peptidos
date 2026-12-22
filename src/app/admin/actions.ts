"use server";

import { randomInt } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { categories, formatCLP, slugify, toCategory, type Product, type Variant } from "@/lib/products";
import { deleteProduct, getProduct, getRegulatoryNote, setProductVisible, setRegulatory, setVariants, upsertProduct } from "@/lib/catalog";
import { transaction } from "@/lib/db";
import { adjustStock, recordInitial, type AdjustOp } from "@/lib/inventory";
import { cancelOrder, eraseOrder, refundOrder, settlePaid } from "@/lib/order-flow";
import { regulatoryLabel, toRegulatoryStatus } from "@/lib/regulatory";
import { getOrder, markShipped, setOrderNote } from "@/lib/orders";
import { getSettings, saveSettings } from "@/lib/settings";
import { cleanOrderPrefix, courierSlots, defaultSettings } from "@/lib/config";
import { bluexDefault } from "@/lib/bluex";
import { sendTransferReminder, sendBackInStockEmails, sendReviewReward, sendShippedEmail } from "@/lib/email";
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
import { deleteLot, saveLot } from "@/lib/lots";
import { isDayKey } from "@/lib/period";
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
  // El stock de las presentaciones que ya existen se cambia en Inventario; aquí solo cuenta el de las nuevas.
  const known = new Map((before?.variants ?? []).map((v) => [v.id, v.stock]));
  for (const v of variants) if (known.has(v.id)) v.stock = known.get(v.id) ?? null;
  await transaction(async () => {
    await upsertProduct(product);
    await setVariants(slug, variants);
    await recordInitial(variants.filter((v) => !known.has(v.id)).map((v) => v.id), actor);
  });

  const changes = diffProduct(before, product, variants);
  if (!before) {
    await logAudit(actor, "producto.crear", { entity: "producto", entityId: slug, summary: `Creó el producto «${name}» (${variants.length} ${variants.length === 1 ? "presentación" : "presentaciones"})`, details: changes });
  } else if (changes.length > 0) {
    await logAudit(actor, "producto.editar", { entity: "producto", entityId: slug, summary: `Editó «${name}»: ${summarizeChanges(changes, "")}`, details: changes });
  }

  // Si el producto estaba agotado y vuelve a tener stock, se avisa a quienes lo pidieron.
  if (before && isOut(before)) await notifyBackInStock(slug);
  refreshStore();
  redirect("/admin/productos");
}

const isOut = (p: Product) => p.variants.length > 0 && p.variants.every((v) => v.stock === 0);

// Avisa a quienes pidieron «avísame cuando vuelva» si el producto se puede comprar de nuevo.
async function notifyBackInStock(slug: string) {
  const p = await getProduct(slug); // solo si está publicado
  if (!p || isOut(p)) return;
  const watchers = await stockWatchers(slug);
  if (watchers.length === 0) return;
  await sendBackInStockEmails({ name: p.name, slug }, watchers.map((w) => w.email), await getSettings());
  await clearStockWatchers(slug);
}

const ADJUST_OPS: readonly string[] = ["entrada", "salida", "conteo", "sin-control"] satisfies AdjustOp[];

export async function adjustStockAction(form: FormData) {
  const actor = await requireAdmin();
  const variantId = str(form, "variantId");
  const op = str(form, "op");
  const raw = str(form, "qty");
  const reason = str(form, "reason").slice(0, 200);
  const back = (q: Record<string, string>): never => redirect(`/admin/inventario?${new URLSearchParams(q)}`);
  if (!ADJUST_OPS.includes(op)) back({ error: "operacion" });
  if (reason.length < 3) back({ error: "motivo" });
  const qty = Number(raw);
  if (op !== "sin-control" && (!/^\d{1,6}$/.test(raw) || (qty === 0 && op !== "conteo"))) back({ error: "cantidad" });
  const r = await adjustStock(variantId, op as AdjustOp, qty, reason, actor);
  if (!r.ok) return back({ error: r.error });
  const text = (n: number | null) => (n == null ? "sin control" : String(n));
  await logAudit(actor, "inventario.ajustar", { entity: "producto", entityId: r.slug, summary: `Stock de ${r.label}: ${text(r.before)} → ${text(r.after)} (${reason})` });
  if (r.before === 0 && r.after !== 0) await notifyBackInStock(r.slug);
  refreshStore();
  back({ guardado: `${r.label}: ${text(r.before)} → ${text(r.after)}` });
}

// Lotes: registro opcional, sin efecto en el stock.
export async function saveLotAction(form: FormData) {
  const actor = await requireAdmin();
  const lot = str(form, "lot").slice(0, 60);
  const expires = str(form, "expires");
  const units = str(form, "units");
  if (!lot || (expires && !isDayKey(expires)) || (units && !/^\d{1,6}$/.test(units))) redirect("/admin/inventario?error=lote");
  const v = await saveLot({ variantId: str(form, "variantId"), lot, expires: expires || undefined, units: units ? Number(units) : undefined }, actor.name);
  if (!v) redirect("/admin/inventario?error=no-existe");
  await logAudit(actor, "lote.guardar", { entity: "producto", entityId: v.slug, summary: `Lote ${lot} de ${v.label}${expires ? `, vence ${expires}` : ""}${units ? `, ${units} unidades recibidas` : ""}` });
  redirect("/admin/inventario?guardado=lote");
}

export async function removeLot(id: number) {
  const actor = await requireAdmin();
  const gone = await deleteLot(id);
  if (gone) await logAudit(actor, "lote.borrar", { entity: "lote", entityId: String(id), summary: `Quitó el lote ${gone.lot} (${gone.variantId})`, details: gone });
  redirect("/admin/inventario?guardado=lote");
}

export async function saveStockAlert(form: FormData) {
  const actor = await requireAdmin();
  const before = (await getSettings()).stockMinimo;
  const next = Math.max(0, Math.min(9999, num(form, "stockMinimo", before)));
  if (next !== before) {
    await saveSettings({ stockMinimo: next });
    await logAudit(actor, "inventario.alerta", { entity: "ajustes", summary: `Alerta de stock bajo: ${before} → ${next} unidades` });
  }
  redirect("/admin/inventario?guardado=alerta");
}

// Estado regulatorio: «autorizada» exige escribir el respaldo (resolución o registro) que lo demuestra.
export async function saveRegulatory(form: FormData) {
  const actor = await requireAdmin();
  const slug = str(form, "slug");
  const status = toRegulatoryStatus(str(form, "status"));
  const note = str(form, "note").slice(0, 500);
  const p = await getProduct(slug, { includeHidden: true });
  if (!p) redirect("/admin/productos");
  if (status === "autorizada" && note.length < 5) redirect(`/admin/productos/${encodeURIComponent(slug)}?regulatorio=respaldo#regulatorio`);
  const old = p.regulatoryStatus ?? "pendiente";
  const oldNote = await getRegulatoryNote(slug);
  if (old !== status || oldNote !== note) {
    await setRegulatory(slug, status, note);
    await logAudit(actor, "regulatorio.estado", { entity: "producto", entityId: slug, summary: `Estado regulatorio de «${p.name}»: ${regulatoryLabel[old]} → ${regulatoryLabel[status]}`, details: { respaldoAntes: oldNote, respaldo: note } });
  }
  refreshStore();
  redirect(`/admin/productos/${encodeURIComponent(slug)}?regulatorio=ok#regulatorio`);
}

export async function setOnlyAuthorized(on: boolean) {
  const actor = await requireAdmin();
  await saveSettings({ soloAutorizados: on });
  await logAudit(actor, "regulatorio.regla", { entity: "ajustes", summary: on ? "Activó la regla: solo se venden productos con autorización verificada" : "Desactivó la regla: se venden también productos sin autorización verificada" });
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

// Borra el pedido de la base (queda en la auditoría). Para conservarlo están «Anular» y «Marcar reembolsado».
async function removeOne(actor: Awaited<ReturnType<typeof requireAdmin>>, id: string) {
  const done = await eraseOrder(id, actor);
  if (!done) return false;
  const { order, released } = done;
  await logAudit(actor, "pedido.anular", {
    entity: "pedido",
    entityId: id,
    summary: `Eliminó el pedido ${id} (${order.status}, ${formatCLP(order.total)})${released ? " y devolvió el stock" : ""}`,
    details: { estado: order.status, total: order.total, items: order.items },
  });
  return true;
}

// Anula un pedido sin pagar: se conserva en la lista y vuelven su stock reservado y su cupón.
export async function cancelOrderAction(id: string) {
  const actor = await requireAdmin();
  const done = await cancelOrder(id, actor);
  if (done) await logAudit(actor, "pedido.anular", { entity: "pedido", entityId: id, summary: `Anuló el pedido ${id} (${formatCLP(done.order.total)})${done.released ? " y devolvió el stock reservado" : ""}` });
  refreshStore();
  revalidatePath("/admin/pedidos");
}

export async function refundOrderAction(form: FormData) {
  const actor = await requireAdmin();
  const id = str(form, "id");
  const returnStock = form.get("devolverStock") === "on";
  const order = await refundOrder(id, actor, returnStock);
  if (order) await logAudit(actor, "pedido.reembolsar", { entity: "pedido", entityId: id, summary: `Marcó como reembolsado el pedido ${id} (${formatCLP(order.total)})${returnStock ? " y devolvió las unidades al stock" : ", sin devolver unidades al stock"}` });
  refreshStore();
  revalidatePath("/admin/pedidos");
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
  const patch: Omit<Settings, "textos" | "stockMinimo" | "soloAutorizados"> = {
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
  // Descuenta el stock si no estaba reservado y envía los correos (ver order-flow.ts).
  const paid = await settlePaid(str(form, "id"), "transferencia", actor);
  if (paid) {
    await logAudit(actor, "pedido.confirmar_pago", { entity: "pedido", entityId: paid.id, summary: `Confirmó el pago por transferencia del pedido ${paid.id} (${formatCLP(paid.total)})` });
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
