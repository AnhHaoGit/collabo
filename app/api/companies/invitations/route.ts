import { jsonError } from "@/lib/api-response";
import { currentViewer } from "@/lib/campaign-api";
import { myCompanyInvites } from "@/lib/db/company-invites";

/** Brand and agency invitations waiting for the signed-in member. */
export async function GET() {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  return Response.json({ invites: await myCompanyInvites(viewer.id) });
}
