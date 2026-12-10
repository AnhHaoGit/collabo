import { jsonError } from "@/lib/api-response";
import { findCampaign, isLead, type CampaignDocument, type Viewer } from "@/lib/db/campaigns";
import { getCurrentUser } from "@/lib/session";

export type RouteContext = { params: Promise<{ id: string }> };

type Loaded =
  | { ok: true; viewer: Viewer; campaign: CampaignDocument }
  | { ok: false; response: Response };

export async function readJson<T = Record<string, unknown>>(request: Request): Promise<T | null> {
  try {
    const body = (await request.json()) as unknown;
    return body && typeof body === "object" ? (body as T) : null;
  } catch {
    return null;
  }
}

export async function currentViewer(): Promise<Viewer | null> {
  const user = await getCurrentUser();
  return user ? { id: user.id, username: user.username, role: user.role } : null;
}

/** Signed-in member plus the campaign from the route, optionally lead-only. */
export async function loadCampaign(context: RouteContext, options: { lead?: boolean } = {}): Promise<Loaded> {
  const viewer = await currentViewer();

  if (!viewer) {
    return { ok: false, response: jsonError("You need to sign in first.", 401) };
  }

  const { id } = await context.params;
  const campaign = await findCampaign(id);

  if (!campaign) {
    return { ok: false, response: jsonError("We couldn't find this campaign.", 404) };
  }

  if (options.lead && !isLead(campaign, viewer.id)) {
    return { ok: false, response: jsonError("Only Campaign Leads can do this.", 403) };
  }

  return { ok: true, viewer, campaign };
}
