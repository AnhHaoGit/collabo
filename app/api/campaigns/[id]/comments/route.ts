import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { addComments, commentsOf } from "@/lib/db/campaign-comments";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const loaded = await loadSpace(context);
  return loaded.ok ? Response.json(await commentsOf(loaded.space)) : loaded.response;
}

/** { postId, text } or { postId, read: true } */
export async function POST(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  if (!body) return jsonError("Invalid request body.", 400);
  return reply(await addComments(loaded.space, body), "item", 201);
}
