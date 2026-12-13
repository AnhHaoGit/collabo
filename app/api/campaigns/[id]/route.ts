import { jsonError } from "@/lib/api-response";
import { loadCampaign, readJson, type RouteContext } from "@/lib/campaign-api";
import { parseCampaignFields } from "@/lib/campaign-parse";
import {
  PUBLISHED_STATUSES,
  countIssues,
  sectionIssues,
  type CampaignStatus,
} from "@/lib/campaign-types";
import {
  activityOf,
  buildCampaignView,
  canSee,
  companiesOf,
  countView,
  deleteDraft,
  findCampaign,
  hasAmounts,
  isInvited,
  isLead,
  isOpenStatus,
  memberOf,
  setCampaignStatus,
  updateCampaignFields,
} from "@/lib/db/campaigns";
import { findCompanyById } from "@/lib/db/companies";
import { campaignLimit } from "@/lib/db/plans";
import { currencyOf } from "@/lib/money";

export async function GET(request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context);
  if (!loaded.ok) return loaded.response;
  const { viewer, campaign } = loaded;

  const companies = await companiesOf(viewer.id);
  const brandIds = companies.brands.map((brand) => brand.id);

  if (!canSee(campaign, viewer.id, brandIds) && !(await isInvited(campaign, viewer.id))) {
    return jsonError("This campaign is private to its brand.", 403);
  }

  const url = new URL(request.url);
  if (url.searchParams.get("view") === "1" && !memberOf(campaign, viewer.id) && campaign.status !== "draft") {
    await countView(campaign);
  }

  const view = await buildCampaignView(campaign, viewer, companies);
  return Response.json({
    campaign: view,
    activity: memberOf(campaign, viewer.id) ? activityOf(campaign).slice(0, 30) : [],
  });
}

/** Save fields (and maybe publish), or change the status. Leads only. */
export async function PATCH(request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context, { lead: true });
  if (!loaded.ok) return loaded.response;
  const { viewer, campaign } = loaded;

  const payload = await readJson<{ fields?: unknown; publish?: unknown; status?: unknown }>(request);
  if (!payload) return jsonError("Invalid request body.");

  if (typeof payload.status === "string") {
    const status = payload.status as CampaignStatus;
    if (campaign.status === "draft") return jsonError("Publish the draft before changing its status.", 409);
    if (!PUBLISHED_STATUSES.includes(status)) return jsonError("Unknown status.", 422);
    if (campaign.status === status) return jsonError("The campaign already has this status.", 409);
    /* Opening a finished campaign again counts as one more running campaign. */
    if (isOpenStatus(status) && !isOpenStatus(campaign.status)) {
      const limit = await campaignLimit(campaign.brandId);
      if (limit) return jsonError(limit, 402);
    }
    await setCampaignStatus(campaign, viewer, status);
  } else {
    const fields = parseCampaignFields(payload.fields);
    const publish = payload.publish === true;
    const mustBeComplete = publish || campaign.status !== "draft";

    if (!fields.overview.name.trim()) return jsonError("Give the campaign a name first.", 422);

    if (fields.overview.currency !== currencyOf(campaign.fields) && (await hasAmounts(campaign._id!.toString()))) {
      return jsonError("This campaign already has amounts written down, so its currency can't change.", 409);
    }

    if (mustBeComplete) {
      const issues = sectionIssues(fields);
      if (countIssues(issues)) {
        return Response.json({ error: "Some required fields are still empty.", issues }, { status: 422 });
      }
    }

    if (publish && campaign.status === "draft") {
      const limit = await campaignLimit(campaign.brandId);
      if (limit) return jsonError(limit, 402);
    }

    const brand = await findCompanyById(campaign.brandId);
    const brandMemberIds = brand?.members.map((member) => member.userId) ?? [];
    if (!brandMemberIds.includes(fields.resources.contactUserId)) {
      fields.resources.contactUserId = campaign.fields.resources.contactUserId || viewer.id;
    }

    await updateCampaignFields(campaign, viewer, fields, publish);
  }

  const fresh = await findCampaign(campaign._id!.toString());
  const view = await buildCampaignView(fresh!, viewer);
  return Response.json({ campaign: view, activity: activityOf(fresh!).slice(0, 30) });
}

/** Only drafts can be deleted; published campaigns get cancelled instead. */
export async function DELETE(_request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context);
  if (!loaded.ok) return loaded.response;
  const { viewer, campaign } = loaded;

  if (!isLead(campaign, viewer.id)) return jsonError("Only Campaign Leads can delete a draft.", 403);
  if (campaign.status !== "draft") {
    return jsonError("Published campaigns cannot be deleted. Cancel it instead.", 409);
  }

  await deleteDraft(campaign);
  return Response.json({ ok: true });
}
