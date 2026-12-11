import { jsonError } from "@/lib/api-response";
import { loadCampaign, readJson, type RouteContext } from "@/lib/campaign-api";
import { cancelInvite, listInvites, sendInvite } from "@/lib/db/campaigns";

/** Invitations sent for this campaign (leads only). */
export async function GET(_request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context, { lead: true });
  if (!loaded.ok) return loaded.response;
  return Response.json({ invites: await listInvites(loaded.campaign) });
}

/** Invite a KOL or agency member: { userId, message?, offeredFee? } */
export async function POST(request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context, { lead: true });
  if (!loaded.ok) return loaded.response;
  const body = await readJson(request);
  if (!body || typeof body.userId !== "string") return jsonError("Pick someone to invite.", 422);
  const result = await sendInvite(loaded.campaign, loaded.viewer, {
    userId: body.userId,
    message: typeof body.message === "string" ? body.message : "",
    offeredFee: typeof body.offeredFee === "number" ? body.offeredFee : null,
  });
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ ok: true }, { status: 201 });
}

/** Cancel a waiting invitation: ?inviteId= */
export async function DELETE(request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context, { lead: true });
  if (!loaded.ok) return loaded.response;
  const inviteId = new URL(request.url).searchParams.get("inviteId") ?? "";
  const done = await cancelInvite(loaded.campaign, inviteId);
  if (!done) return jsonError("That invitation is no longer open.", 404);
  return Response.json({ invites: await listInvites(loaded.campaign) });
}
