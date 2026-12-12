import { jsonError } from "@/lib/api-response";
import { currentViewer, readJson } from "@/lib/campaign-api";
import { findCompanyById, isCompanyAdmin } from "@/lib/db/companies";
import { cancelCompanyInvite, listCompanyInvites, sendCompanyInvite } from "@/lib/db/company-invites";
import { findUserByEmail, findUserByUsername } from "@/lib/db/users";

type RouteContext = { params: Promise<{ id: string }> };

async function loadAdmin(context: RouteContext) {
  const viewer = await currentViewer();
  if (!viewer) return { error: jsonError("You need to sign in first.", 401) } as const;
  const { id } = await context.params;
  const company = await findCompanyById(id);
  if (!company) return { error: jsonError("We couldn't find this company.", 404) } as const;
  if (!isCompanyAdmin(company, viewer.id)) return { error: jsonError("Only company admins can manage invitations.", 403) } as const;
  return { viewer, company, id } as const;
}

/** Invitations this company sent, with their answers. Admins only. */
export async function GET(_request: Request, context: RouteContext) {
  const loaded = await loadAdmin(context);
  if ("error" in loaded) return loaded.error;
  return Response.json({ invites: await listCompanyInvites(loaded.id) });
}

/** Invite a member by email or username: { identifier, message? } */
export async function POST(request: Request, context: RouteContext) {
  const loaded = await loadAdmin(context);
  if ("error" in loaded) return loaded.error;
  const body = await readJson(request);
  const identifier = typeof body?.identifier === "string" ? body.identifier.trim() : "";
  if (!identifier) return jsonError("Enter the email or username of a Collabo member.", 422);

  const member = (await findUserByEmail(identifier)) ?? (await findUserByUsername(identifier));
  if (!member) return jsonError("No Collabo member matches that email or username.", 404);

  const message = typeof body?.message === "string" ? body.message.trim() : "";
  const result = await sendCompanyInvite(loaded.company, loaded.viewer, member.id, message);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ invites: await listCompanyInvites(loaded.id) }, { status: 201 });
}

/** Cancel a waiting invitation: ?inviteId= */
export async function DELETE(request: Request, context: RouteContext) {
  const loaded = await loadAdmin(context);
  if ("error" in loaded) return loaded.error;
  const inviteId = new URL(request.url).searchParams.get("inviteId") ?? "";
  if (!(await cancelCompanyInvite(loaded.id, inviteId))) return jsonError("That invitation is no longer open.", 404);
  return Response.json({ invites: await listCompanyInvites(loaded.id) });
}
