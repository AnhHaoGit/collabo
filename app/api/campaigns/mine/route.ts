import { jsonError } from "@/lib/api-response";
import { currentViewer } from "@/lib/campaign-api";
import { myCampaigns } from "@/lib/db/documents";

/** Campaigns the signed-in member is part of (for dashboards and pickers). */
export async function GET() {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  return Response.json({ campaigns: await myCampaigns(viewer.id) });
}
