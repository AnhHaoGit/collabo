import { jsonError } from "@/lib/api-response";
import { loadCampaign, readJson, type RouteContext } from "@/lib/campaign-api";
import type { ApplicationStatus } from "@/lib/campaign-types";
import {
  applyToCampaign,
  decideApplication,
  findCampaign,
  listApplications,
  withdrawApplication,
  type DecideResult,
} from "@/lib/db/campaigns";
import { MAX_UNPAID_CREATORS } from "@/lib/plans";

const STATUSES: (ApplicationStatus | "all")[] = ["pending", "approved", "rejected", "withdrawn", "expired", "all"];

const DECIDE_ERRORS: Record<Exclude<DecideResult, "ok">, [string, number]> = {
  missing: ["We couldn't find this application.", 404],
  decided: ["Someone already answered this application.", 409],
  locked: ["The campaign already works with another agency. Only its members can join.", 409],
  owing: [`This campaign owes Collabo for ${MAX_UNPAID_CREATORS} creators or more. A Campaign Lead has to pay in the Collabo fees tab before anyone else can be invited or approved.`, 402],
  left: ["The applicant is no longer in that company, so the application was closed.", 409],
};

/** Applications for Campaign Leads to review. */
export async function GET(request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context, { lead: true });
  if (!loaded.ok) return loaded.response;

  const param = new URL(request.url).searchParams.get("status") ?? "pending";
  const status = STATUSES.includes(param as ApplicationStatus) ? (param as ApplicationStatus | "all") : "pending";

  return Response.json({ applications: await listApplications(loaded.campaign, status) });
}

/** Send an application. */
export async function POST(request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context);
  if (!loaded.ok) return loaded.response;

  const payload = await readJson<Record<string, unknown>>(request);
  if (!payload) return jsonError("Invalid request body.");
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const fee = typeof payload.proposedFee === "number" ? payload.proposedFee : null;

  const result = await applyToCampaign(loaded.campaign, loaded.viewer, {
    agencyId: text(payload.agencyId),
    message: text(payload.message),
    proposedFee: fee,
    feeNegotiable: payload.feeNegotiable === true,
    availableFrom: text(payload.availableFrom),
    contentIdea: text(payload.contentIdea),
    links: Array.isArray(payload.links) ? payload.links.map(text).slice(0, 5) : [],
    answers: Array.isArray(payload.answers) ? payload.answers.map(text) : [],
    agreed: payload.agreed === true,
  });

  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ ok: true }, { status: 201 });
}

/** Approve or decline. */
export async function PATCH(request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context, { lead: true });
  if (!loaded.ok) return loaded.response;

  const payload = await readJson<{ applicationId?: unknown; approve?: unknown; reason?: unknown }>(request);
  const applicationId = typeof payload?.applicationId === "string" ? payload.applicationId : "";
  if (!applicationId || typeof payload?.approve !== "boolean") {
    return jsonError("Pick an application and a decision.", 422);
  }

  const result = await decideApplication(
    loaded.campaign,
    loaded.viewer,
    applicationId,
    payload.approve,
    typeof payload.reason === "string" ? payload.reason : "",
  );
  if (result !== "ok") return jsonError(...DECIDE_ERRORS[result]);

  const campaign = await findCampaign(loaded.campaign._id!.toString());
  return Response.json({ applications: await listApplications(campaign!, "pending") });
}

/** The applicant takes their waiting application back. */
export async function DELETE(_request: Request, context: RouteContext) {
  const loaded = await loadCampaign(context);
  if (!loaded.ok) return loaded.response;

  const done = await withdrawApplication(loaded.campaign, loaded.viewer);
  if (!done) return jsonError("You have no application waiting for review.", 404);
  return Response.json({ ok: true });
}
