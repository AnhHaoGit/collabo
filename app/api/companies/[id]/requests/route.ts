import { jsonError } from "@/lib/api-response";
import { currentViewer, readJson } from "@/lib/campaign-api";
import { findCompanyById, isCompanyAdmin } from "@/lib/db/companies";
import { decideJoinRequest, listJoinRequests, type JoinDecision } from "@/lib/db/company-requests";
import type { JoinStatus } from "@/lib/join-types";

type RouteContext = { params: Promise<{ id: string }> };

const STATUSES: (JoinStatus | "all")[] = ["pending", "approved", "rejected", "withdrawn", "expired", "all"];

const ERRORS: Record<Exclude<JoinDecision, "ok">, [string, number]> = {
  missing: ["We couldn't find this request.", 404],
  decided: ["Another admin already answered this request.", 409],
  forbidden: ["Only admins can answer join requests.", 403],
  taken: ["This person joined another brand first, so the request was closed.", 409],
};

async function loadAdmin(context: RouteContext) {
  const viewer = await currentViewer();
  if (!viewer) return { error: jsonError("You need to sign in first.", 401) } as const;
  const { id } = await context.params;
  const company = await findCompanyById(id);
  if (!company) return { error: jsonError("We couldn't find this company.", 404) } as const;
  if (!isCompanyAdmin(company, viewer.id)) return { error: jsonError("Only admins can see join requests.", 403) } as const;
  return { viewer, company } as const;
}

export async function GET(request: Request, context: RouteContext) {
  const loaded = await loadAdmin(context);
  if ("error" in loaded) return loaded.error;
  const param = new URL(request.url).searchParams.get("status") ?? "pending";
  const status = STATUSES.includes(param as JoinStatus) ? (param as JoinStatus | "all") : "pending";
  return Response.json({ requests: await listJoinRequests(loaded.company, status) });
}

/** Approve or decline: { requestId, approve, reason? } */
export async function PATCH(request: Request, context: RouteContext) {
  const loaded = await loadAdmin(context);
  if ("error" in loaded) return loaded.error;
  const body = await readJson(request);
  const requestId = typeof body?.requestId === "string" ? body.requestId : "";
  if (!requestId || typeof body?.approve !== "boolean") return jsonError("Pick a request and a decision.", 422);
  const result = await decideJoinRequest(
    loaded.company,
    loaded.viewer,
    requestId,
    body.approve,
    typeof body.reason === "string" ? body.reason : "",
  );
  if (result !== "ok") return jsonError(...ERRORS[result]);
  return Response.json({ ok: true });
}
