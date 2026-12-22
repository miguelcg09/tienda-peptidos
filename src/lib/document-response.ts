import "server-only";
import { showCertificates } from "./features";
import { fileName, getDocument, readFile } from "./documents";

export const pdfNotFound = () => new Response("Documento no disponible", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

// PDF de un documento. El público solo recibe la versión vigente de los publicados; el panel (`team`), cualquiera.
// Todo lo que no corresponde responde igual (404), para no revelar qué documentos están en revisión.
export async function pdfResponse(req: Request, id: string, team: boolean) {
  const q = new URL(req.url).searchParams;
  const doc = /^\d{1,10}$/.test(id) ? await getDocument(Number(id)) : null;
  if (!doc || doc.version === 0) return pdfNotFound();
  if (!team && doc.kind === "coa" && !showCertificates()) return pdfNotFound();
  const asked = q.get("v");
  const version = asked && /^\d{1,6}$/.test(asked) ? Number(asked) : doc.version;
  if (!team && (doc.status !== "publicado" || version !== doc.version)) return pdfNotFound();
  const file = await readFile(doc.id, version);
  if (!file) return pdfNotFound();
  // Se pregunta siempre si sigue vigente: un certificado desactivado deja de verse al momento.
  const headers = { ETag: `"${file.sha256}"`, "Cache-Control": team ? "private, no-store" : "public, no-cache" };
  if (!team && req.headers.get("if-none-match") === headers.ETag) return new Response(null, { status: 304, headers });
  return new Response(file.data, {
    headers: { ...headers, "Content-Type": "application/pdf", "Content-Length": String(file.data.byteLength), "Content-Disposition": `${q.has("descargar") ? "attachment" : "inline"}; filename="${fileName(doc, version)}"` },
  });
}
