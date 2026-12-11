import { jsonError } from "@/lib/api-response";
import { currentViewer } from "@/lib/campaign-api";
import { bookableCampaigns } from "@/lib/db/campaigns";

/** Campaigns the signed-in lead could invite ?userId= to. */
export async function GET(request: Request) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const userId = new URL(request.url).searchParams.get("userId") ?? "";
  if (!userId) return jsonError("Pick someone to invite.", 422);
  if (userId === viewer.id) return jsonError("You can't invite yourself.", 422);
  return Response.json({ campaigns: await bookableCampaigns(viewer.id, userId) });
}
