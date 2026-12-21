import "server-only";
import { trackingLink, type Settings } from "./config";
import { formatCLP } from "./products";
import type { Order } from "./orders";
import type { Review } from "./reviews";
import { publicUrl } from "@/lib/site";
import { getPalette } from "./palettes";
import { whatsappDigits, whatsappLink } from "./whatsapp";

// Correos transaccionales. Con RESEND_API_KEY se envían por Resend;
// sin ella se imprimen en la consola (útil en desarrollo).

type Mail = { to: string; subject: string; html: string; text: string };

// Un fallo al enviar un correo (caída de internet o del proveedor) nunca debe tumbar el pedido: el pedido ya
// quedó guardado, así que el error se anota en el registro y se sigue.
async function send(mail: Mail, settings: Settings): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? `${settings.name} <onboarding@resend.dev>`;
  if (!apiKey) {
    console.log(`[correo no enviado: falta RESEND_API_KEY]\nPara: ${mail.to}\nAsunto: ${mail.subject}\n\n${mail.text}`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [mail.to], subject: mail.subject, html: mail.html, text: mail.text }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error(`Resend respondió ${res.status}: ${await res.text()}`);
    return res.ok;
  } catch (err) {
    console.error(`No se pudo enviar el correo a ${mail.to}:`, err);
    return false;
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function itemsText(order: Order) {
  const lines = order.items.map((i) => `- ${i.name} × ${i.qty}: ${formatCLP(i.unitPrice * i.qty)}`);
  if (order.discount > 0) lines.push(`- Descuento${order.coupon ? ` (${order.coupon})` : ""}: -${formatCLP(order.discount)}`);
  return lines.join("\n");
}

// ---- Diseño de los correos
// HTML compatible con clientes de correo (Gmail, Outlook, Apple Mail): tablas, estilos en línea, ancho 600 px y
// sin imágenes externas (muchos clientes las bloquean). Los colores salen de la paleta elegida en Ajustes.

type Theme = { ink: string; text: string; muted: string; accent: string; onAccent: string; bg: string; soft: string; tint: string; line: string };
// Tipografía de la marca (Inter; títulos en Montserrat) donde el cliente de correo carga fuentes web (Apple Mail,
// iPhone, Outlook para Mac); Gmail y Outlook de Windows usan Helvetica/Arial, con el mismo tamaño y peso.
const FONT = "Inter,'Helvetica Neue',Helvetica,Arial,sans-serif";
const DISPLAY = "Montserrat,Inter,'Helvetica Neue',Helvetica,Arial,sans-serif";
// Gancho para estilos de cifras (montos, seguimiento).
const NUM = "font-variant-numeric:tabular-nums;";
// Aqua de NeoPep CL: solo líneas y detalles.
const CYAN = "#26c6c8";
// Etiqueta pequeña en mayúsculas (títulos de bloques).
const label = (color: string) => `font:700 11px/1.2 ${FONT};letter-spacing:1.6px;text-transform:uppercase;color:${color}`;

function themeOf(settings: Settings): Theme {
  const t = getPalette(settings.palette).light;
  return { ink: t.fg, text: "#374151", muted: "#4b5563", accent: t.accent, onAccent: t.onAccent, bg: "#f5f7f8", soft: "#f5f7f8", tint: "#d6f7ef", line: "#e5e7eb" };
}

// El modo oscuro de Gmail (iPhone/Android) invierte colores: un fondo con background-image no se invierte,
// y este par de capas con mix-blend-mode mantiene blanco el texto blanco (solo aplica dentro de Gmail).
const keepBg = (c: string) => `background-color:${c};background-image:linear-gradient(${c},${c})`;
const keepWhite = (html: string) => `<span class="gmail-blend-screen"><span class="gmail-blend-difference">${html}</span></span>`;

function button(th: Theme, href: string, label: string, kind: "primary" | "ghost" = "primary") {
  const style = kind === "primary"
    ? `background-color:${th.accent};color:${th.onAccent};border:2px solid ${th.accent}`
    : `background-color:#ffffff;color:${th.ink};border:2px solid ${th.ink}`;
  const bg = kind === "primary" ? th.accent : "#ffffff";
  // Celda con bgcolor: si un cliente de correo quita el fondo del enlace, el botón sigue con su color.
  const primary = kind === "primary";
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="display:inline-table;border-collapse:separate;margin:4px 8px 4px 0;vertical-align:middle"><tr><td bgcolor="${bg}" style="${primary ? keepBg(bg) : `background-color:${bg}`};border-radius:10px"><a href="${esc(href)}" style="${style}${primary ? `;${keepBg(bg)}` : ""};display:inline-block;padding:14px 26px;border-radius:10px;font:700 16px/1.2 ${FONT};letter-spacing:0.1px;text-decoration:none">${primary ? keepWhite(esc(label)) : esc(label)}</a></td></tr></table>`;
}

// Caja con título pequeño en mayúsculas (bloques del correo).
function box(th: Theme, title: string, inner: string, opts: { tint?: boolean } = {}) {
  const bg = opts.tint ? th.tint : th.soft;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${bg}" style="border-collapse:separate;margin:0 0 16px;border:1px solid ${opts.tint ? "#cfe9f3" : th.line};border-radius:14px;background-color:${bg}">
    <tr><td style="padding:20px 22px">
      <div style="${label(opts.tint ? th.accent : th.muted)};margin:0 0 12px">${esc(title)}</div>
      ${inner}
    </td></tr></table>`;
}

function rows(th: Theme, pairs: [string, string][], mono = false) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font:15px/1.45 ${FONT}">${pairs
    .map(([k, v], i) => `<tr>
      <td style="padding:9px 14px 9px 0;color:${th.muted};white-space:nowrap;vertical-align:top;${i ? `border-top:1px solid ${th.line};` : ""}">${esc(k)}</td>
      <td style="padding:9px 0;color:${th.ink};font-weight:700;text-align:right;${mono ? NUM : ""}${i ? `border-top:1px solid ${th.line};` : ""}">${esc(v)}</td></tr>`)
    .join("")}</table>`;
}

function steps(th: Theme, list: string[]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 16px">${list
    .map((html, i) => `<tr>
      <td width="44" style="vertical-align:top;padding:0 0 14px"><div style="width:30px;height:30px;border-radius:15px;${keepBg(th.accent)};color:${th.onAccent};font:800 14px/30px ${FONT};text-align:center">${keepWhite(String(i + 1))}</div></td>
      <td style="vertical-align:top;padding:5px 0 14px;font:16px/1.5 ${FONT};color:${th.text}">${html}</td></tr>`)
    .join("")}</table>`;
}

function itemsHtml(order: Order, th: Theme = themeOf({ palette: "" } as Settings)) {
  const line = (k: string, v: string, extra = "") =>
    `<tr><td style="padding:11px 12px 11px 0;font:15px/1.4 ${FONT};color:${th.ink};${extra}">${k}</td><td style="padding:11px 0;font:600 15px/1.4 ${FONT};${NUM}color:${th.ink};text-align:right;white-space:nowrap;${extra}">${v}</td></tr>`;
  const items = order.items
    .map((i) => line(`${esc(i.name)} <span style="color:${th.muted}">× ${i.qty}</span>`, formatCLP(i.unitPrice * i.qty), `border-bottom:1px solid ${th.line};`))
    .join("");
  const discount = order.discount > 0 ? line(`Descuento${order.coupon ? ` (${esc(order.coupon)})` : ""}`, `-${formatCLP(order.discount)}`, `color:${th.accent};`) : "";
  const ship = line(`Envío${order.customer.courier ? ` · ${esc(order.customer.courier)}` : ""}`, order.shipping ? formatCLP(order.shipping) : "Gratis");
  const total = `<tr><td style="padding:16px 12px 2px 0;border-top:2px solid ${th.accent};font:800 17px/1.2 ${FONT};color:${th.ink}">Total</td><td style="padding:16px 0 2px;border-top:2px solid ${th.accent};font:800 24px/1.1 ${FONT};${NUM}letter-spacing:-0.3px;color:${th.accent};text-align:right">${formatCLP(order.total)}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${items}${discount}${ship}${total}</table>`;
}

const p = (th: Theme, html: string, extra = "") => `<p style="margin:0 0 16px;font:16px/1.6 ${FONT};color:${th.text};${extra}">${html}</p>`;

// Marco común: franja con la marca, título grande, contenido y pie con contacto y aviso de uso.
function layout(settings: Settings, title: string, body: string, opts: { eyebrow?: string; preheader?: string } = {}) {
  const th = themeOf(settings);
  const waHref = whatsappLink(settings.whatsapp, "Hola, tengo una consulta.");
  const contact = [esc(settings.email), waHref ? `<a href="${esc(waHref)}" style="color:${th.ink}">WhatsApp</a>` : ""].filter(Boolean).join(" · ");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Montserrat:wght@600;700&display=swap" rel="stylesheet">
<style>@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Montserrat:wght@600;700&display=swap');u + .body .gmail-blend-screen{background:#000;mix-blend-mode:screen}u + .body .gmail-blend-difference{background:#000;mix-blend-mode:difference}</style></head>
<body class="body" style="margin:0;padding:0;background-color:${th.bg}">
${opts.preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(opts.preheader)}</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${th.bg}" style="background-color:${th.bg}"><tr><td align="center" style="padding:28px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:600px;background-color:#ffffff;border:1px solid #d9dee7;border-radius:16px;border-collapse:separate;overflow:hidden">
    <tr><td bgcolor="#0f4c5c" style="background-color:#0f4c5c;padding:0;font-size:0;line-height:0">
      <img src="${publicUrl()}/email/neopep-cabecera.png" width="596" alt="${esc(settings.name)} · Péptidos de investigación" style="display:block;border:0;outline:none;width:100%;max-width:596px;height:auto">
    </td></tr>
    <tr><td style="padding:0;font-size:0;line-height:0"><div style="height:4px;${keepBg(CYAN)}"></div></td></tr>
    <tr><td style="padding:34px 32px 10px">
      ${opts.eyebrow ? `<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:separate;margin:0 0 16px"><tr><td bgcolor="${th.tint}" style="background-color:${th.tint};border-radius:999px;padding:7px 14px;${label(th.accent)}"><span style="color:${CYAN}">&#9679;</span>&nbsp; ${esc(opts.eyebrow)}</td></tr></table>` : ""}
      <h1 style="margin:0 0 16px;font:700 28px/1.2 ${DISPLAY};letter-spacing:-0.3px;color:${th.ink}">${title}</h1>
      ${body}
    </td></tr>
    <tr><td bgcolor="${th.soft}" style="padding:24px 32px 28px;border-top:1px solid ${th.line};background-color:${th.soft}">
      <p style="margin:0 0 6px;font:700 15px/1.4 ${FONT};color:${th.ink}">¿Tienes dudas?</p>
      <p style="margin:0 0 16px;font:14px/1.55 ${FONT};color:${th.text}">Responde este correo y te contestamos${contact ? `.<br>${contact}` : "."}</p>
      <p style="margin:0 0 6px;font:700 13px/1.4 ${FONT};color:${th.ink}">${esc(settings.name)} · <a href="${publicUrl()}" style="color:${th.accent};text-decoration:none">${esc(publicUrl().replace(/^https?:\/\/(www\.)?/, ""))}</a></p>
      <p style="margin:0;font:12px/1.55 ${FONT};color:${th.muted}">${esc(settings.disclaimer)}</p>
    </td></tr>
  </table>
</td></tr></table></body></html>`;
}

const addressOf = (o: Order) =>
  `${o.customer.address}${o.customer.reference ? ` (${o.customer.reference})` : ""}, ${o.customer.comuna}, ${o.customer.region}` +
  (o.customer.courier ? ` · Envío: ${o.customer.courier}${o.customer.branch ? `, retira en ${o.customer.branch}` : ""}` : "");
const trackUrl = (o: Order) => `${publicUrl()}/pedido?orden=${o.id}`;

const reviewUrl = (o: Order) => `${publicUrl()}/pedido?orden=${o.id}&email=${encodeURIComponent(o.customer.email)}#resenas`;

// Bloque de dirección de despacho.
const addressBox = (th: Theme, o: Order) => {
  const c = o.customer;
  const where = `${c.address}${c.reference ? ` (${c.reference})` : ""}, ${c.comuna}, ${c.region}`;
  const how = c.courier ? `<br><span style="color:${th.muted}">${c.branch ? `Retira en: ${esc(c.branch)}` : `Envío por ${esc(c.courier)}`}</span>` : "";
  return box(th, c.branch ? "Retiro en sucursal" : "Despacho a", `<div style="font:15px/1.55 ${FONT};color:${th.text}"><strong>${esc(c.name)}</strong><br>${esc(where)}${how}</div>`);
};

const summaryBox = (th: Theme, o: Order) => box(th, `Tu pedido ${o.id}`, itemsHtml(o, th));

export async function sendOrderEmails(order: Order, settings: Settings) {
  const c = order.customer;
  const th = themeOf(settings);
  const address = addressOf(order);

  const customerMail: Mail = {
    to: c.email,
    subject: `Pedido ${order.id} confirmado · ${settings.name}`,
    text: `Hola ${c.name},\n\nRecibimos tu pago. Este es el detalle de tu pedido ${order.id}:\n\n${itemsText(order)}\nEnvío: ${order.shipping ? formatCLP(order.shipping) : "Gratis"}\nTotal: ${formatCLP(order.total)}\n\nDespacho a: ${address}\n\nTe avisaremos por este medio cuando salga con su número de seguimiento. Puedes ver el estado en ${trackUrl(order)}\n\n${settings.name} · ${settings.email}`,
    html: layout(
      settings,
      `¡Pago recibido, ${esc(firstName(c.name))}!`,
      p(th, `Tu pedido <strong>${order.id}</strong> está confirmado y ya lo estamos preparando.`) +
        steps(th, [
          `<strong>Pago confirmado.</strong> No tienes que hacer nada más.`,
          `<strong>Preparamos y despachamos</strong> tu pedido con envío con seguimiento.`,
          `<strong>Te enviamos el número de seguimiento</strong> por correo apenas salga.`,
        ]) +
        summaryBox(th, order) +
        addressBox(th, order) +
        `<div style="margin:4px 0 20px">${button(th, trackUrl(order), "Ver mi pedido")}</div>`,
      { eyebrow: "Pedido confirmado", preheader: `Tu pedido ${order.id} está confirmado. Te avisaremos cuando salga.` },
    ),
  };

  const storeMail: Mail = {
    to: process.env.ORDERS_NOTIFY_EMAIL ?? settings.email,
    subject: `Nuevo pedido ${order.id} · ${formatCLP(order.total)}`,
    text: `Pedido ${order.id} pagado.\n\nCliente: ${c.name}\nRUT: ${c.rut}\nCorreo: ${c.email}\nTeléfono: ${c.phone}\nDirección: ${address}\n\n${itemsText(order)}\nEnvío: ${order.shipping ? formatCLP(order.shipping) : "Gratis"}\nTotal: ${formatCLP(order.total)}\nReferencia de pago: ${order.paymentRef ?? "-"}`,
    html: layout(
      settings,
      `Nuevo pedido pagado · ${formatCLP(order.total)}`,
      customerBox(th, order) + summaryBox(th, order) +
        p(th, `Referencia de pago: ${esc(order.paymentRef ?? "-")}`, `font-size:12px;color:${th.muted}`) +
        `<div style="margin:4px 0 20px">${button(th, `${publicUrl()}/admin/pedidos`, "Abrir en el panel")}</div>`,
      { eyebrow: `Pedido ${order.id}` },
    ),
  };

  await Promise.all([send(customerMail, settings), send(storeMail, settings)]);
}

// Datos del cliente para los avisos internos de la tienda.
const customerBox = (th: Theme, o: Order) =>
  box(th, "Cliente", rows(th, [["Nombre", o.customer.name], ["RUT", o.customer.rut], ["Correo", o.customer.email], ["Teléfono", o.customer.phone], ["Dirección", addressOf(o)]]));

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

export async function sendShippedEmail(order: Order, settings: Settings) {
  const c = order.customer;
  const th = themeOf(settings);
  const tracking = order.tracking ?? "-";
  const courier = trackingLink(settings.trackingUrl, order.tracking);
  await send(
    {
      to: c.email,
      subject: `Tu pedido ${order.id} va en camino · ${settings.name}`,
      text: `Hola ${c.name},\n\nTu pedido ${order.id} fue despachado a ${addressOf(order)}.\n\nNúmero de seguimiento: ${tracking}${courier ? `\nSigue tu envío: ${courier}` : ""}\n\n${itemsText(order)}\n\nRecomendamos refrigerar los viales al recibirlos.\n\nCuando lo recibas, cuéntanos cómo te fue: ${reviewUrl(order)}\n\n${settings.name} · ${settings.email}`,
      html: layout(
        settings,
        `Tu pedido va en camino, ${esc(firstName(c.name))}`,
        p(th, `Despachamos tu pedido <strong>${order.id}</strong>. Con este número puedes seguirlo en la web del courier:`) +
          box(th, "Número de seguimiento", `<div style="font:800 28px/1.15 ${FONT};${NUM}letter-spacing:1.5px;color:${th.ink}">${esc(tracking)}</div>`, { tint: true }) +
          `<div style="margin:0 0 20px">${courier ? button(th, courier, /blue\.cl/i.test(courier) ? "Seguir mi envío en Blue Express" : "Seguir mi envío") : ""}${button(th, trackUrl(order), "Ver mi pedido", courier ? "ghost" : "primary")}</div>` +
          box(th, "Al recibirlo", `<div style="font:15px/1.55 ${FONT};color:${th.text}">Recomendamos guardar los viales en el refrigerador apenas los recibas.</div>`) +
          addressBox(th, order) +
          summaryBox(th, order) +
          p(th, `¿Cómo te fue? <a href="${reviewUrl(order)}" style="color:${th.accent};font-weight:600">Deja tu reseña</a>: ayuda a otros investigadores${settings.reviewRewardPct > 0 ? ` y te regalamos un ${settings.reviewRewardPct}% para tu próxima compra` : ""}.`),
        { eyebrow: "Pedido despachado", preheader: `Seguimiento ${tracking}. Tu pedido ${order.id} va en camino.` },
      ),
    },
    settings,
  );
}

// Datos bancarios para pagar por transferencia (se configuran en /admin/ajustes).
function bankLines(s: Settings) {
  return [
    ["Banco", s.bankName],
    ["Tipo de cuenta", s.bankAccountType],
    ["Número de cuenta", s.bankAccount],
    ["Titular", s.bankHolder],
    ["RUT", s.bankRut],
    ["Correo", s.bankEmail],
  ].filter(([, v]) => v.trim()) as [string, string][];
}

// Pedido creado con "transferencia": el cliente recibe los datos y la tienda un aviso de pedido pendiente.
export async function sendTransferEmails(order: Order, settings: Settings) {
  const c = order.customer;
  const th = themeOf(settings);
  const bank = bankLines(settings);
  const bankText = [...bank, ["Comentario", `Pedido ${order.id}`]].map(([k, v]) => `${k}: ${v}`).join("\n");
  const contact = settings.bankEmail || settings.email;
  const hasWa = Boolean(whatsappDigits(settings.whatsapp));
  const wa = whatsappLink(settings.whatsapp, `Hola, envío el comprobante del pedido ${order.id} por ${formatCLP(order.total)}.`);
  const mailto = `mailto:${contact}?subject=${encodeURIComponent(`Comprobante pedido ${order.id}`)}`;

  const customerMail: Mail = {
    to: c.email,
    subject: `Pedido ${order.id} recibido · cómo pagar por transferencia · ${settings.name}`,
    text: `Hola ${c.name},\n\nRecibimos tu pedido ${order.id}. Para confirmarlo, transfiere ${formatCLP(order.total)} a:\n\n${bankText}\n\nEnvía el comprobante respondiendo a este correo (${contact})${hasWa && wa ? ` o por WhatsApp: ${wa}` : ""}. Reservamos tu pedido por 24 horas y lo despachamos apenas confirmemos el abono.\n\nDetalle:\n${itemsText(order)}\nEnvío: ${order.shipping ? formatCLP(order.shipping) : "Gratis"}\nTotal: ${formatCLP(order.total)}\n\nDespacho a: ${addressOf(order)}\nEstado del pedido: ${trackUrl(order)}\n\n${settings.name} · ${settings.email}`,
    html: layout(
      settings,
      `¡Gracias por tu pedido, ${esc(firstName(c.name))}!`,
      p(th, `Tu pedido <strong>${order.id}</strong> está reservado. Solo falta la transferencia para confirmarlo.`) +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;margin:0 0 20px;${keepBg(th.accent)};border-radius:14px"><tr><td bgcolor="${th.accent}" style="padding:24px 24px;${keepBg(th.accent)};border-radius:14px">
          <div style="${label("#ffffff")};margin:0 0 8px">${keepWhite("Monto a transferir")}</div>
          <div style="font:800 38px/1.1 ${FONT};${NUM}letter-spacing:-0.8px;color:#ffffff">${keepWhite(formatCLP(order.total))}</div>
          <div style="margin-top:10px"><span style="display:inline-block;padding:5px 10px;border-radius:999px;background-color:#ffffff;color:${th.accent};font:700 12px/1 ${FONT}">Reservado por 24 horas</span></div>
        </td></tr></table>` +
        steps(th, [
          `<strong>Transfiere ${formatCLP(order.total)}</strong> a la cuenta de abajo, con el número de pedido en el comentario.`,
          `<strong>Envíanos el comprobante</strong> respondiendo este correo${hasWa ? " o por WhatsApp" : ""}.`,
          `<strong>Despachamos</strong> apenas veamos el abono y te mandamos el número de seguimiento.`,
        ]) +
        box(th, "Datos para transferir", rows(th, [...bank, ["Comentario", `Pedido ${order.id}`]], true), { tint: true }) +
        `<div style="margin:0 0 22px">${wa ? button(th, wa, "Enviar comprobante por WhatsApp") : ""}${button(th, mailto, "Enviar por correo", wa ? "ghost" : "primary")}</div>` +
        summaryBox(th, order) +
        addressBox(th, order) +
        `<div style="margin:4px 0 20px">${button(th, trackUrl(order), "Ver mi pedido", "ghost")}</div>`,
      { eyebrow: "Pedido recibido", preheader: `Transfiere ${formatCLP(order.total)} para confirmar tu pedido ${order.id}. Lo reservamos por 24 horas.` },
    ),
  };

  const storeMail: Mail = {
    to: process.env.ORDERS_NOTIFY_EMAIL ?? settings.email,
    subject: `Pedido ${order.id} pendiente de transferencia · ${formatCLP(order.total)}`,
    text: `Pedido ${order.id} creado con pago por transferencia. Cuando veas el abono, confírmalo en el panel (Pedidos > Confirmar pago recibido).\n\nCliente: ${c.name}\nRUT: ${c.rut}\nCorreo: ${c.email}\nTeléfono: ${c.phone}\nDirección: ${addressOf(order)}\n\n${itemsText(order)}\nEnvío: ${order.shipping ? formatCLP(order.shipping) : "Gratis"}\nTotal: ${formatCLP(order.total)}`,
    html: layout(
      settings,
      `Pendiente de transferencia · ${formatCLP(order.total)}`,
      p(th, `Cuando veas el abono de <strong>${formatCLP(order.total)}</strong>, confírmalo en el panel (Pedidos &gt; Confirmar pago recibido).`) +
        customerBox(th, order) + summaryBox(th, order) +
        `<div style="margin:4px 0 20px">${button(th, `${publicUrl()}/admin/pedidos`, "Abrir en el panel")}</div>`,
      { eyebrow: `Pedido ${order.id}` },
    ),
  };

  await Promise.all([send(customerMail, settings), send(storeMail, settings)]);
}

// Aviso a quienes pidieron "avísame cuando vuelva" un producto.
export async function sendBackInStockEmails(product: { name: string; slug: string }, emails: string[], settings: Settings) {
  const th = themeOf(settings);
  const url = `${publicUrl()}/productos/${product.slug}`;
  await Promise.all(
    emails.map((to) =>
      send(
        {
          to,
          subject: `${product.name} volvió a estar disponible · ${settings.name}`,
          text: `Hola,\n\nNos pediste que te avisáramos: ${product.name} ya está disponible otra vez.\n\n${url}\n\n${settings.name} · ${settings.email}`,
          html: layout(
            settings,
            `${esc(product.name)} volvió`,
            p(th, `Nos pediste que te avisáramos: <strong>${esc(product.name)}</strong> ya está disponible otra vez. El stock es limitado.`) +
              `<div style="margin:4px 0 20px">${button(th, url, "Ver producto")}</div>`,
            { eyebrow: "De vuelta en stock", preheader: `${product.name} ya está disponible otra vez.` },
          ),
        },
        settings,
      ),
    ),
  );
}

// Aviso a la tienda cuando llega una reseña nueva (queda pendiente de aprobación en el panel).
export async function sendReviewNotice(review: Review, productName: string, settings: Settings) {
  const th = themeOf(settings);
  const url = `${publicUrl()}/admin/resenas`;
  await send(
    {
      to: process.env.ORDERS_NOTIFY_EMAIL ?? settings.email,
      subject: `Nueva reseña de ${productName}: ${review.rating} estrellas`,
      text: `${review.name} dejó una reseña de ${productName} (${review.rating} de 5) en el pedido ${review.orderId}.\n\n${review.body || "(sin comentario)"}\n\nAprobar o rechazar: ${url}`,
      html: layout(
        settings,
        `Nueva reseña de ${esc(productName)}`,
        p(th, `<strong>${esc(review.name)}</strong> · ${"★".repeat(review.rating)}${"☆".repeat(Math.max(0, 5 - review.rating))} · pedido ${esc(review.orderId)}`) +
          box(th, "Comentario", `<div style="font:15px/1.55 ${FONT};color:${th.text}">${esc(review.body) || "<em>Sin comentario</em>"}</div>`) +
          `<div style="margin:4px 0 20px">${button(th, url, "Aprobar o rechazar")}</div>`,
        { eyebrow: "Reseña pendiente" },
      ),
    },
    settings,
  );
}

// Premio por reseña: cupón de un solo uso cuando la reseña se publica.
export async function sendReviewReward(to: string, code: string, pct: number, expires: string, productName: string, settings: Settings) {
  const th = themeOf(settings);
  const url = `${publicUrl()}/productos`;
  await send(
    {
      to,
      subject: `Gracias por tu reseña: ${pct}% para tu próxima compra · ${settings.name}`,
      text: `Hola,\n\nPublicamos tu reseña de ${productName}. Gracias por tomarte el tiempo.\n\nTu cupón: ${code}\n${pct}% de descuento en tu próxima compra, un solo uso, válido hasta el ${expires}.\n\nEscríbelo en el checkout: ${url}\n\n${settings.name} · ${settings.email}`,
      html: layout(
        settings,
        `Gracias por tu reseña`,
        p(th, `Publicamos tu reseña de <strong>${esc(productName)}</strong>. Como agradecimiento, este cupón es para ti:`) +
          `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;margin:0 0 18px;border:2px dashed ${th.accent};border-radius:14px;background-color:${th.tint}"><tr><td align="center" style="padding:26px 18px">
            <div style="font:800 34px/1 ${FONT};color:${th.accent}">${pct}% OFF</div>
            <div style="margin:12px 0 8px;font:800 24px/1 ${FONT};letter-spacing:3px;color:${th.ink}">${esc(code)}</div>
            <div style="font:13px/1.4 ${FONT};color:${th.muted}">Un solo uso · válido hasta el ${esc(expires)}</div>
          </td></tr></table>` +
          p(th, "Escríbelo en el checkout de tu próxima compra.") +
          `<div style="margin:4px 0 20px">${button(th, url, "Ver productos")}</div>`,
        { eyebrow: "Tu cupón", preheader: `${pct}% de descuento para tu próxima compra: ${code}` },
      ),
    },
    settings,
  );
}

// Recordatorio manual desde el panel: el pedido sigue pendiente de transferencia. Devuelve si el correo salió.
export async function sendTransferReminder(order: Order, settings: Settings) {
  const c = order.customer;
  const th = themeOf(settings);
  const bank = bankLines(settings);
  const bankText = [...bank, ["Comentario", `Pedido ${order.id}`]].map(([k, v]) => `${k}: ${v}`).join("\n");
  const contact = settings.bankEmail || settings.email;
  const wa = whatsappLink(settings.whatsapp, `Hola, envío el comprobante del pedido ${order.id} por ${formatCLP(order.total)}.`);
  const mailto = `mailto:${contact}?subject=${encodeURIComponent(`Comprobante pedido ${order.id}`)}`;
  return send(
    {
      to: c.email,
      subject: `Tu pedido ${order.id} espera la transferencia · ${settings.name}`,
      text: `Hola ${c.name},\n\nTe recordamos que tu pedido ${order.id} sigue reservado, pero aún no vemos la transferencia de ${formatCLP(order.total)}.\n\n${bankText}\n\nSi ya transferiste, envíanos el comprobante respondiendo este correo${wa ? ` o por WhatsApp: ${wa}` : ""}. Si ya no lo quieres, no tienes que hacer nada: liberaremos la reserva.\n\nDetalle:\n${itemsText(order)}\nTotal: ${formatCLP(order.total)}\nEstado del pedido: ${trackUrl(order)}\n\n${settings.name} · ${settings.email}`,
      html: layout(
        settings,
        `${esc(firstName(c.name))}, tu pedido te espera`,
        p(th, `Tu pedido <strong>${order.id}</strong> sigue reservado, pero aún no vemos la transferencia de <strong>${formatCLP(order.total)}</strong>.`) +
          box(th, "Datos para transferir", rows(th, [...bank, ["Comentario", `Pedido ${order.id}`]], true), { tint: true }) +
          p(th, "Si ya transferiste, envíanos el comprobante y lo confirmamos. Si ya no lo quieres, no tienes que hacer nada: liberaremos la reserva.") +
          `<div style="margin:0 0 22px">${wa ? button(th, wa, "Enviar comprobante por WhatsApp") : ""}${button(th, mailto, "Enviar por correo", wa ? "ghost" : "primary")}</div>` +
          summaryBox(th, order),
        { eyebrow: "Recordatorio de pago", preheader: `Tu pedido ${order.id} sigue reservado: falta la transferencia de ${formatCLP(order.total)}.` },
      ),
    },
    settings,
  );
}
