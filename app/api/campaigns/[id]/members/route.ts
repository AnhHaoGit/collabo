import { jsonError } from "@/lib/api-response";
import { loadCampaign, readJson, type RouteContext } from "@/lib/campaign-api";
import type { CampaignDocument, MemberResult, Viewer } from "@/lib/db/campaigns";
import {
  activityOf,
  companiesOf,
  findCampaign,
  inviteCandidates,
  inviteTeammates,
  isLead,
  listMembers,
  memberOf,
  pendingCounts,
  removeMember,
  setMemberRole,
  summaryOf,
} from "@/lib/db/campaigns";
import { creatorFeeBlock } from "@/lib/db/creator-fees";

const MEMBER_ERRORS: Record<Exclude<MemberResult, "ok">, [string, number]> = {
  missing: ["We couldn't find this campaign.", 404],
  forbidden: ["Only Campaign Leads can do this.", 403],
  creator: ["The person who created the campaign cannot be demoted or removed by others.", 409],
  "last-lead": ["A campaign needs at least one Campaign Lead. Promote someone else first.", 409],
  "not-brand": ["Only members of the campaign's brand can be Campaign Leads.", 409],
  "not-member": ["This person is not in the campaign.", 404],
  held: ["Collabo still holds money for this person in this campaign. It has to be released or given back first.", 409],
};

async function snapshot(campaign: CampaignDocument, viewer: Viewer) {
  const lead = isLead(campaign, viewer.id);
  const id = campaign._id!.toString();
  const [members, candidates, pending] = await Promise.all([
    listMembers(campaign),
    lead ? inviteCandidates(campaign) : Promise.resolve([]),
    lead ? pendingCounts([id]) : Promise.resolve(new Map<string, number>()),
  ]);

  return {
    campaign: summaryOf(campaign, viewer.id, pending.get(id) ?? 0),
    createdBy: campaign.createdBy,
    members,
    candidates,
    lockedAgencyId: campaign.lockedAgencyId,
    myRole: memberOf(campaign, viewer.id)?.role ?? null,
    activity: memberOf(campaign, viewer.id) ? activityOf(campaign).slice(0, 40) : [],
  };
}

async function fresh(campaign: CampaignDocument, viewer: Viewer) {
  const updated = await findCampaign(campaign._id!.toString());
  return Response.json(await snapshot(updated!, viewer));
}

/** Members and brand teammates of the campaign's brand can see the team. */
export async function GET(_request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context);
  if (!loaded.ok) return loaded.response;
  const { viewer, campaign } = loaded;

  if (!memberOf(campaign, viewer.id)) {
    const { brands } = await companiesOf(viewer.id);
    if (!brands.some((brand) => brand.id === campaign.brandId)) {
      return jsonError("Only campaign members and its brand team can see the members.", 403);
    }
  }

  return Response.json(await snapshot(campaign, viewer));
}

/** Invite brand teammates. They join once they accept. */
export async function POST(request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context, { lead: true });
  if (!loaded.ok) return loaded.response;
  const { viewer, campaign } = loaded;

  const payload = await readJson<{ userIds?: unknown }>(request);
  const userIds = Array.isArray(payload?.userIds)
    ? payload.userIds.filter((value): value is string => typeof value === "string")
    : [];
  if (!userIds.length) return jsonError("Pick at least one teammate.", 422);

  if (campaign.status === "cancelled") return jsonError("This campaign is cancelled.", 409);

  const owing = await creatorFeeBlock(campaign._id!.toString());
  if (owing) return jsonError(owing, 402);

  const { invited } = await inviteTeammates(campaign, viewer, userIds);
  if (!invited) return jsonError("Nobody new could be invited. Only members of the brand can be invited.", 422);

  return fresh(campaign, viewer);
}

/** Promote to Campaign Lead or move back to Collaborator. */
export async function PATCH(request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context, { lead: true });
  if (!loaded.ok) return loaded.response;
  const { viewer, campaign } = loaded;

  const payload = await readJson<{ userId?: unknown; role?: unknown }>(request);
  const userId = typeof payload?.userId === "string" ? payload.userId : "";
  const role = payload?.role === "lead" || payload?.role === "collaborator" ? payload.role : null;
  if (!userId || !role) return jsonError("Pick a member and a role.", 422);

  const result = await setMemberRole(campaign, viewer, userId, role);
  if (result !== "ok") return jsonError(...MEMBER_ERRORS[result]);

  return fresh(campaign, viewer);
}

/** Leads remove people; anyone may remove themselves (leave). */
export async function DELETE(request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context);
  if (!loaded.ok) return loaded.response;
  const { viewer, campaign } = loaded;

  const raw = new URL(request.url).searchParams.get("userId") ?? "";
  const userId = raw === "me" ? viewer.id : raw;
  if (!userId) return jsonError("Pick a member.", 422);

  if (userId !== viewer.id && !isLead(campaign, viewer.id)) {
    return jsonError("Only Campaign Leads can remove people.", 403);
  }

  const result = await removeMember(campaign, viewer, userId);
  if (result !== "ok") return jsonError(...MEMBER_ERRORS[result]);

  if (userId === viewer.id) return Response.json({ left: true });
  return fresh(campaign, viewer);
}
