import { jsonError } from "@/lib/api-response";
import { currentViewer, readJson } from "@/lib/campaign-api";
import { findCompanyById } from "@/lib/db/companies";
import { joinState, sendJoinRequest, withdrawJoinRequest } from "@/lib/db/company-requests";

type RouteContext = { params: Promise<{ id: string }> };

async function load(context: RouteContext) {
  const viewer = await currentViewer();
  if (!viewer) return { error: jsonError("You need to sign in first.", 401) } as const;
  const { id } = await context.params;
  const company = await findCompanyById(id);
  if (!company) return { error: jsonError("We couldn't find this company.", 404) } as const;
  return { viewer, company } as const;
}

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** Whether the signed-in member can ask to join, and their last request. */
export async function GET(_request: Request, context: RouteContext) {
  const loaded = await load(context);
  if ("error" in loaded) return loaded.error;
  return Response.json(await joinState(loaded.company, loaded.viewer));
}

/** Ask to join the brand. Admins review it. */
export async function POST(request: Request, context: RouteContext) {
  const loaded = await load(context);
  if ("error" in loaded) return loaded.error;
  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");
  const result = await sendJoinRequest(loaded.company, loaded.viewer, {
    position: text(body.position),
    department: text(body.department),
    message: text(body.message),
    workEmail: text(body.workEmail),
    linkedinUrl: text(body.linkedinUrl),
  });
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json(await joinState(loaded.company, loaded.viewer), { status: 201 });
}

/** Take a waiting request back. */
export async function DELETE(_request: Request, context: RouteContext) {
  const loaded = await load(context);
  if ("error" in loaded) return loaded.error;
  const done = await withdrawJoinRequest(loaded.company, loaded.viewer.id);
  if (!done) return jsonError("You have no request waiting.", 404);
  return Response.json(await joinState(loaded.company, loaded.viewer));
}
