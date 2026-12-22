// Textos legales por defecto (términos, envíos y devoluciones, privacidad) y sus marcadores.
// Se editan en /admin/ajustes. Son versiones breves y generales, pensadas para Chile, con solo
// los datos necesarios; un abogado debe revisarlas antes de publicar. Formato: "## " inicia un título, una línea en blanco separa párrafos y
// las líneas que empiezan con "- " forman una lista.

export const legalPlaceholders: [string, string][] = [
  ["{{tienda}}", "nombre de la tienda"],
  ["{{razon_social}}", "razón social o nombre del vendedor"],
  ["{{rut}}", "RUT del vendedor"],
  ["{{domicilio}}", "domicilio comercial"],
  ["{{correo}}", "correo de contacto"],
  ["{{whatsapp}}", "WhatsApp"],
  ["{{envio}}", "costo de envío"],
  ["{{envio_gratis}}", "monto desde el que el envío es gratis"],
  ["{{sitio}}", "dirección del sitio"],
];

type LegalValues = {
  name: string; email: string; whatsapp: string; shippingCost: number; freeShippingFrom: number;
  legalName: string; legalRut: string; legalAddress: string;
};

const clp = (n: number) => `$${Math.round(n).toLocaleString("es-CL")}`;

// Reemplaza los marcadores; si un dato legal aún no está, lo deja visible entre corchetes.
export function renderLegal(text: string, s: LegalValues, siteUrl: string) {
  const values: Record<string, string> = {
    "{{tienda}}": s.name,
    "{{razon_social}}": s.legalName || "[razón social por completar]",
    "{{rut}}": s.legalRut || "[RUT por completar]",
    "{{domicilio}}": s.legalAddress || "[domicilio por completar]",
    "{{correo}}": s.email,
    "{{whatsapp}}": "del botón verde del sitio", // el número no se publica; el botón abre el chat
    "{{envio}}": clp(s.shippingCost),
    "{{envio_gratis}}": clp(s.freeShippingFrom),
    "{{sitio}}": siteUrl.replace(/^https?:\/\//, ""),
  };
  return text.replace(/\{\{[a-z_]+\}\}/g, (m) => values[m] ?? m);
}

export const legalUpdatedDefault = "21 de diciembre de 2026";

export const terminosDefault = `## Uso exclusivo para investigación
Los productos de {{tienda}} se venden únicamente para investigación in vitro y uso de laboratorio. No son medicamentos ni suplementos, no cuentan con registro sanitario y no están destinados al consumo humano ni a fines diagnósticos o terapéuticos.

Al comprar declaras ser mayor de 18 años, adquirir los productos con fines de investigación y contar con los conocimientos necesarios para manipularlos. Nos reservamos el derecho de rechazar pedidos cuando existan indicios de un uso distinto.

## Información de los productos
Las descripciones tienen fines informativos y científicos; no constituyen recomendaciones de uso ni de dosis. Las imágenes son referenciales y el stock puede variar sin previo aviso.

## Precios y pago
Los precios se expresan en pesos chilenos e incluyen impuestos. El costo de envío se informa antes de pagar. Puedes pagar con tarjeta, a través de una plataforma de pago externa, o por transferencia bancaria; no almacenamos datos de tarjetas. El pedido se confirma una vez acreditado el pago.

## Despacho
Despachamos a todo Chile con seguimiento. Los plazos son referenciales y dependen de la empresa de transporte. El comprador es responsable de la exactitud de la dirección entregada.

## Cambios y devoluciones
Tienes 10 días corridos desde la recepción para arrepentirte de tu compra, con el vial cerrado y sin uso. Si el producto llega dañado, con falla o equivocado, lo reemplazamos o te devolvemos el dinero. Las condiciones están en la página Envíos y devoluciones. Esto no limita los derechos que te da la Ley 19.496.

## Responsabilidad
{{tienda}} responde por que el producto entregado corresponda al que figura en su ficha y en tu pedido. No se hace responsable del uso que se les dé una vez entregados ni de daños derivados de un uso contrario a estos términos.

## Modificaciones y contacto
Podemos actualizar estos términos en cualquier momento; la versión vigente es la publicada en este sitio. {{tienda}} es una marca operada por {{razon_social}}. Se rigen por las leyes de Chile. Consultas a {{correo}}.`;

export const enviosDefault = `## Cobertura y plazos
Enviamos a todo Chile mediante empresas de transporte con seguimiento. Los pedidos pagados antes de las 16:00 de un día hábil se despachan el mismo día. Los plazos habituales son de 1 a 3 días hábiles en la Región Metropolitana y de 2 a 6 días hábiles en regiones; son referenciales y dependen del transportista.

## Costo
El costo de envío se muestra en el carrito antes de pagar. Los pedidos desde {{envio_gratis}} tienen envío gratis.

## Embalaje
Los productos viajan sellados y protegidos, en un embalaje discreto. Al recibirlos, recomendamos refrigerarlos según lo indicado en cada ficha.

## Seguimiento
Al despachar tu pedido te enviamos el número de seguimiento por correo. También puedes consultar el estado en "Seguir mi pedido".

## Dirección de entrega
Revisa que la dirección y el punto en el mapa sean correctos. Los reenvíos por datos incorrectos o entregas fallidas pueden tener un costo adicional.

## Derecho a retracto
Puedes arrepentirte de tu compra dentro de 10 días corridos desde que recibes el producto. Escríbenos a {{correo}} con tu número de pedido y el motivo. El vial debe venir cerrado, con su sello intacto, sin reconstituir y en su empaque original. No aceptamos la devolución de viales abiertos, reconstituidos o manipulados, porque ya no podemos garantizar su integridad.

## Producto dañado, defectuoso o equivocado
Si el paquete llega dañado, avísanos dentro de 48 horas con fotos del embalaje y del producto. Si el producto tiene una falla o no es el que pediste, escríbenos apenas lo notes. Puedes elegir entre reemplazo o reembolso total.

## Envío de vuelta y reembolso
Si te arrepientes de la compra, el envío de vuelta corre por tu cuenta. Si el producto llegó dañado, con falla o equivocado, lo pagamos nosotros. El reembolso se hace por el mismo medio de pago, entre 5 y 7 días hábiles después de recibir y revisar el producto; tu banco puede tardar unos días más en reflejarlo.

## Cancelaciones
Puedes cancelar sin costo mientras no hayamos entregado el pedido al transportista. Después se aplican las condiciones de devolución.

Las ventas de {{tienda}} las realiza {{razon_social}}. Nada de lo anterior limita la garantía legal ni los demás derechos que te da la Ley 19.496.`;

export const privacidadDefault = `## Responsable del tratamiento
{{tienda}}, operada por {{razon_social}}, con domicilio en Chile, es responsable del tratamiento de los datos personales que entregas en este sitio, conforme a la Ley 19.628 sobre Protección de la Vida Privada.

## Datos que recopilamos
Recopilamos los datos necesarios para procesar tu compra: nombre, RUT, correo electrónico, teléfono y dirección de entrega. Los datos de pago se ingresan directamente en la plataforma de pago; no almacenamos datos de tarjetas.

## Finalidad
Tus datos se utilizan para procesar pedidos, gestionar envíos, emitir documentos de venta, responder consultas y cumplir obligaciones legales. No los usamos con fines publicitarios sin tu autorización.

## Terceros
Compartimos solo la información necesaria con la empresa de transporte que entrega tu pedido, la plataforma de pago y los proveedores tecnológicos que sostienen el sitio. No vendemos tus datos.

## Derechos del titular
Puedes solicitar acceso, rectificación, cancelación u oposición al tratamiento de tus datos escribiendo a {{correo}}.

## Cookies y almacenamiento
El sitio usa solo el almacenamiento necesario para su funcionamiento, como el contenido del carrito. Puedes borrarlo desde tu navegador, aunque esto puede afectar la experiencia de compra.

## Contacto
Consultas sobre privacidad: {{correo}} · WhatsApp {{whatsapp}}.`;
