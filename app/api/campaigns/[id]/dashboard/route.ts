import { jsonError } from "@/lib/api-response";
import { loadCampaign, type RouteContext } from "@/lib/campaign-api";
import { memberOf } from "@/lib/db/campaigns";
import { campaignDashboard } from "@/lib/db/documents";

/** Campaign dashboard: only people in the campaign can open it. */
export async function GET(_request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context);
  if (!loaded.ok) return loaded.response;
  if (!memberOf(loaded.campaign, loaded.viewer.id)) return jsonError("Only people in this campaign can open its dashboard.", 403);
  return Response.json(await campaignDashboard(loaded.campaign, loaded.viewer.id));
}
