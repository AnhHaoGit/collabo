import { jsonError } from "@/lib/api-response";
import { currentViewer } from "@/lib/campaign-api";
import { contractOptions, myCampaigns } from "@/lib/db/documents";

/** ?campaignId= → who the member can contract with. Without it: their campaigns. */
export async function GET(request: Request) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const campaignId = new URL(request.url).searchParams.get("campaignId");
  if (!campaignId) return Response.json({ campaigns: await myCampaigns(viewer.id) });
  const result = await contractOptions(viewer.id, campaignId);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json(result.value);
}
