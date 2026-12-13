import { jsonError } from "@/lib/api-response";
import { currentViewer } from "@/lib/campaign-api";
import { findCompanyById, isCompanyAdmin, listCompaniesForUser, withoutContact } from "@/lib/db/companies";
import { getJoinRequest } from "@/lib/db/company-requests";

type RouteContext = { params: Promise<{ id: string; requestId: string }> };

/** One join request with the applicant's full profile, for admins. */
export async function GET(_request: Request, context: RouteContext) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const { id, requestId } = await context.params;
  const company = await findCompanyById(id);
  if (!company) return jsonError("We couldn't find this company.", 404);
  if (!isCompanyAdmin(company, viewer.id)) return jsonError("Only admins can see join requests.", 403);
  const found = await getJoinRequest(company, requestId);
  if (!found) return jsonError("We couldn't find this request.", 404);
  const companies = await listCompaniesForUser(found.request.applicant.id);
  return Response.json({
    company: { id: String(company._id), name: company.name, logoUrl: company.logoUrl },
    request: found.request,
    profile: found.profile,
    companies: companies.map(withoutContact),
  });
}
