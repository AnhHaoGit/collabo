import { jsonError } from "@/lib/api-response";
import {
  addCompanyMember,
  findCompanyById,
  getCompanyDetail,
  isCompanyAdmin,
  removeCompanyMember,
  setCompanyMemberRole,
} from "@/lib/db/companies";
import { removeUserFromBrandCampaigns } from "@/lib/db/campaigns";
import { findUserByEmail, findUserByUsername } from "@/lib/db/users";
import { getCurrentUser } from "@/lib/session";

type RouteContext = { params: Promise<{ id: string }> };

type MemberPayload = {
  identifier?: unknown;
  userId?: unknown;
  role?: unknown;
};

async function readPayload(request: Request): Promise<MemberPayload | null> {
  try {
    return (await request.json()) as MemberPayload;
  } catch {
    return null;
  }
}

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

  if (!detail.company.myRole) {
    return jsonError("Only members of this company can see its team.", 403);
  }

  return Response.json({ members: detail.members });
}

export async function POST(request: Request, context: RouteContext) {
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
    return jsonError("Only company admins can add team members.", 403);
  }

  const payload = await readPayload(request);

  if (!payload) {
    return jsonError("Invalid request body.");
  }

  const identifier =
    typeof payload.identifier === "string" ? payload.identifier.trim() : "";

  if (!identifier) {
    return jsonError("Enter the email or username of a Collabo member.", 422);
  }

  const member =
    (await findUserByEmail(identifier)) ??
    (await findUserByUsername(identifier));

  if (!member) {
    return jsonError("No Collabo member matches that email or username.", 404);
  }

  const status = await addCompanyMember(id, member.id);

  if (status === "missing") {
    return jsonError("We couldn't find this company.", 404);
  }

  if (status === "exists") {
    return jsonError("That member is already in this company.", 409);
  }

  if (status === "other-agency") {
    return jsonError("That member already works for another agency. People can belong to one agency only.", 409);
  }

  const detail = await getCompanyDetail(id, current.id);

  return Response.json(detail, { status: 201 });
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
    return jsonError("Only company admins can change member roles.", 403);
  }

  const payload = await readPayload(request);

  if (!payload) {
    return jsonError("Invalid request body.");
  }

  const userId = typeof payload.userId === "string" ? payload.userId : "";
  const role = payload.role;

  if (!userId || (role !== "admin" && role !== "member")) {
    return jsonError("Choose a member and a role.", 422);
  }

  const status = await setCompanyMemberRole(id, userId, role);

  if (status === "missing") {
    return jsonError("We couldn't find this company.", 404);
  }

  if (status === "not-member") {
    return jsonError("That person is not in this company.", 404);
  }

  if (status === "last-admin") {
    return jsonError("A company must keep at least one admin.", 409);
  }

  const detail = await getCompanyDetail(id, current.id);

  return Response.json(detail);
}

export async function DELETE(request: Request, context: RouteContext) {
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
    return jsonError("Only company admins can remove team members.", 403);
  }

  const userId = new URL(request.url).searchParams.get("userId") ?? "";

  if (!userId) {
    return jsonError("Choose the member you want to remove.", 422);
  }

  const status = await removeCompanyMember(id, userId);

  /* Leaving a brand also means leaving its campaigns. */
  if (status === "removed" && document.kind === "brand") {
    await removeUserFromBrandCampaigns(id, userId);
  }

  if (status === "missing") {
    return jsonError("We couldn't find this company.", 404);
  }

  if (status === "not-member") {
    return jsonError("That person is not in this company.", 404);
  }

  if (status === "last-admin") {
    return jsonError("A company must keep at least one admin.", 409);
  }

  const detail = await getCompanyDetail(id, current.id);

  return Response.json(detail);
}
