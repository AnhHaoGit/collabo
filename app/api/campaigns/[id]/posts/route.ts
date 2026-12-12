import { after } from "next/server";
import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { addPosts, askForFreshNumbers, listPosts, readDuePosts } from "@/lib/db/campaign-posts";
import { POST_LIMITS } from "@/lib/post-types";

type Context = { params: Promise<{ id: string }> };

function readSoon(campaignId: string, limit: number) {
  after(() => readDuePosts({ campaignId, limit }).catch((error) => console.error("[posts]", error)));
}

/** Published posts of the campaign with their numbers and daily history. */
export async function GET(_request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  return Response.json(await listPosts(loaded.space));
}

/** { links: string[], creatorId? } */
export async function POST(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  if (!body) return jsonError("Invalid request body.", 400);
  const result = await addPosts(loaded.space, body);
  if (result.ok && result.value.added) readSoon(loaded.space.id, POST_LIMITS.perRequest);
  return reply(result, "item", 201);
}

/** Asks for fresh numbers now instead of waiting for the daily check. */
export async function PATCH(_request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const result = await askForFreshNumbers(loaded.space);
  if (result.ok) readSoon(loaded.space.id, result.value.asked);
  return reply(result);
}
