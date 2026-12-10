import { jsonError } from "@/lib/api-response";
import { loadCampaign, type RouteContext } from "@/lib/campaign-api";
import { companiesOf, duplicateCampaign } from "@/lib/db/campaigns";

/** Copy a campaign into a new draft. Any member of the owning brand may. */
export async function POST(_request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context);
  if (!loaded.ok) return loaded.response;
  const { viewer, campaign } = loaded;

  const { brands } = await companiesOf(viewer.id);
  if (viewer.role !== "brand" || !brands.some((brand) => brand.id === campaign.brandId)) {
    return jsonError("Only members of the brand can duplicate its campaigns.", 403);
  }

  const id = await duplicateCampaign(campaign, viewer);
  return Response.json({ id }, { status: 201 });
}
