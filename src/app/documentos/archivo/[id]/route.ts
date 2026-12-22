import { pdfResponse } from "@/lib/document-response";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return pdfResponse(req, (await params).id, false);
}
