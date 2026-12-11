import { jsonError } from "@/lib/api-response";
import { loadCampaign, readJson } from "@/lib/campaign-api";
import { spaceOf, type Result, type Space } from "@/lib/db/workspace";

type Context = { params: Promise<{ id: string }> };

/** Signed-in member of the campaign in the route. Everyone else gets 403. */
export async function loadSpace(context: Context): Promise<{ ok: true; space: Space } | { ok: false; response: Response }> {
  const loaded = await loadCampaign(context);
  if (!loaded.ok) return loaded;
  const space = spaceOf(loaded.campaign, loaded.viewer);
  if (!space) return { ok: false, response: jsonError("Only people in this campaign can open its dashboard.", 403) };
  return { ok: true, space };
}

export async function bodyOf(request: Request): Promise<Record<string, unknown> | null> {
  return readJson(request);
}

export function reply<T>(result: Result<T>, key = "item", status = 200): Response {
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json(result.value === null ? { ok: true } : { [key]: result.value }, { status });
}
