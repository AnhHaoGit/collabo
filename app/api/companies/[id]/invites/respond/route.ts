import { jsonError } from "@/lib/api-response";
import { currentViewer, readJson } from "@/lib/campaign-api";
import { findCompanyById } from "@/lib/db/companies";
import { respondToCompanyInvite } from "@/lib/db/company-invites";

/** The invited person accepts or declines: { accept: boolean } */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const company = await findCompanyById((await context.params).id);
  if (!company) return jsonError("We couldn't find this company.", 404);
  const body = await readJson(request);
  if (typeof body?.accept !== "boolean") return jsonError("Accept or decline the invitation.", 422);
  const result = await respondToCompanyInvite(company, viewer, body.accept);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ ok: true });
}
