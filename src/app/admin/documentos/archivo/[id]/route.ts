import { adminOrNull } from "@/lib/admin";
import { pdfNotFound, pdfResponse } from "@/lib/document-response";

export const dynamic = "force-dynamic";

// Vive bajo /admin porque la cookie de sesión solo se envía ahí.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await adminOrNull())) return pdfNotFound();
  return pdfResponse(req, (await params).id, true);
}
