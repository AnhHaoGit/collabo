import { jsonError } from "@/lib/api-response";
import { currentViewer } from "@/lib/campaign-api";
import {
  agencyCampaigns,
  campaignHistory,
  companiesOf,
  findCampaign,
  getApplication,
  isLead,
} from "@/lib/db/campaigns";
import { findCompanyById, getCompanyDetail, withoutContact } from "@/lib/db/companies";
import { currencyOf } from "@/lib/money";

type RouteContext = { params: Promise<{ id: string; applicationId: string }> };

/** One application with everything a Campaign Lead needs to decide. */
export async function GET(_request: Request, context: RouteContext) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const { id, applicationId } = await context.params;
  const campaign = await findCampaign(id);
  if (!campaign) return jsonError("We couldn't find this campaign.", 404);
  if (!isLead(campaign, viewer.id)) return jsonError("Only Campaign Leads can review applications.", 403);

  const application = await getApplication(campaign, applicationId);
  if (!application) return jsonError("We couldn't find this application.", 404);

  const mine = await companiesOf(viewer.id);
  const viewerBrandIds = mine.brands.map((brand) => brand.id);
  const history = await campaignHistory(application.applicant.id, { exceptId: id, viewerBrandIds });

  let agency = null;
  if (application.origin === "agency" && application.company) {
    const detail = await getCompanyDetail(application.company.id, viewer.id);
    if (detail) {
      const member = detail.members.find((item) => item.userId === application.applicant.id);
      agency = {
        company: withoutContact(detail.company),
        applicantRole: member?.role ?? null,
        stillMember: Boolean(member),
        campaigns: await agencyCampaigns(application.company.id, viewerBrandIds),
      };
    }
  }

  const locked = campaign.lockedAgencyId ? await findCompanyById(campaign.lockedAgencyId) : null;

  return Response.json({
    campaign: {
      id,
      name: campaign.fields.overview.name,
      brand: { id: campaign.brandId, ...campaign.brandSnapshot },
      lockedAgency: locked ? { id: String(locked._id), name: locked.name, logoUrl: locked.logoUrl } : null,
      currency: currencyOf(campaign.fields),
      budgetFeeMin: campaign.fields.budget.feeMin ?? null,
      budgetFeeMax: campaign.fields.budget.feeMax ?? null,
    },
    application,
    history,
    agency,
  });
}
