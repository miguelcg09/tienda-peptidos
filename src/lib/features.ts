// Certificados y pureza: ocultos mientras no existan documentos reales que los respalden (decisión del
// 2026-10-06). Para volver a mostrarlos en fichas, guías y buscadores, poner SHOW_CERTIFICATES=1 en las
// variables de entorno. Una ficha con un certificado cargado (coaUrl) siempre muestra su certificado.
// Con la variable apagada tampoco existe la página /certificados ni el tipo «certificado» en Panel › Documentos
// (en pausa desde el 2026-12-21, hasta tener los certificados del laboratorio).
export const showCertificates = () => process.env.SHOW_CERTIFICATES === "1";
