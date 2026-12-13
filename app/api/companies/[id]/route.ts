import { jsonError } from "@/lib/api-response";
import {
  deleteCompany,
  findCompanyById,
  getCompanyDetail,
  isCompanyAdmin,
  updateCompany,
  withoutContact,
} from "@/lib/db/companies";
import { parseCompanyFields } from "@/lib/profile";
import { cancelBrandCampaigns, removeUserFromAgencyCampaigns, removeUserFromBrandCampaigns } from "@/lib/db/campaigns";
import { closeAccount } from "@/lib/db/billing";
import { companyKey, contactOpen } from "@/lib/db/plans";
import { closeCompanyInvites } from "@/lib/db/company-invites";
import { getCurrentUser } from "@/lib/session";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const current = await getCurrentUser();

  if (!current) {
    return jsonError("You need to sign in first.", 401);
  }

  const { id } = await context.params;
  const detail = await getCompanyDetail(id, current.id);

  if (!detail) {
    return jsonError("We couldn't find this company.", 404);
  }

  /* Anyone signed in can read a company profile. Team emails stay private. */
  if (!detail.company.myRole) {
    const open = await contactOpen(current, companyKey(id));
    return Response.json({
      company: open ? detail.company : withoutContact(detail.company),
      contactHidden: !open && Boolean(detail.company.email || detail.company.phone),
      members: detail.members.map((member) => ({ ...member, email: "" })),
    });
  }

  return Response.json(detail);
}

export async function PATCH(request: Request, context: RouteContext) {
  const current = await getCurrentUser();

  if (!current) {
    return jsonError("You need to sign in first.", 401);
  }

  const { id } = await context.params;
  const document = await findCompanyById(id);

  if (!document) {
    return jsonError("We couldn't find this company.", 404);
  }

  if (!isCompanyAdmin(document, current.id)) {
    return jsonError("Only company admins can edit this profile.", 403);
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return jsonError("Invalid request body.");
  }

  const result = parseCompanyFields(payload, document.kind);

  if (!result.fields) {
    return jsonError(result.error ?? "The company data is not valid.", 422);
  }

  const company = await updateCompany(id, result.fields, current.id);

  if (!company) {
    return jsonError("We couldn't save this company. Please try again.", 500);
  }

  return Response.json({ company });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const current = await getCurrentUser();

  if (!current) {
    return jsonError("You need to sign in first.", 401);
  }

  const { id } = await context.params;
  const document = await findCompanyById(id);

  if (!document) {
    return jsonError("We couldn't find this company.", 404);
  }

  if (!isCompanyAdmin(document, current.id)) {
    return jsonError("Only company admins can delete this profile.", 403);
  }

  const open = await closeAccount(id);
  if (open) return jsonError(open, 409);

  const deleted = await deleteCompany(id);

  if (deleted) await closeCompanyInvites(id);

  /* Without the brand, its open campaigns stop and its team leaves them. */
  if (deleted && document.kind === "brand") {
    await cancelBrandCampaigns(id, current);
    for (const member of document.members) {
      await removeUserFromBrandCampaigns(id, member.userId);
    }
  }

  if (deleted && document.kind === "agency") {
    for (const member of document.members) await removeUserFromAgencyCampaigns(id, member.userId);
  }

  return Response.json({ ok: true });
}
