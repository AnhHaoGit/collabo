import { jsonError } from "@/lib/api-response";
import { loadCampaign, readJson, type RouteContext } from "@/lib/campaign-api";
import { respondToInvite } from "@/lib/db/campaigns";

/** The invitee accepts or declines: { accept: boolean } */
export async function POST(request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context);
  if (!loaded.ok) return loaded.response;
  const body = await readJson(request);
  if (typeof body?.accept !== "boolean") return jsonError("Accept or decline the invitation.", 422);
  const result = await respondToInvite(loaded.campaign, loaded.viewer, body.accept);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ ok: true });
}
