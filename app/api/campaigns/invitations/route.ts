import { jsonError } from "@/lib/api-response";
import { currentViewer } from "@/lib/campaign-api";
import { myPendingInvites } from "@/lib/db/campaigns";

/** Invitations waiting for the signed-in member. */
export async function GET() {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  return Response.json({ invites: await myPendingInvites(viewer.id) });
}
