import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { changeComment, removeComment } from "@/lib/db/campaign-comments";

type Context = { params: Promise<{ id: string; commentId: string }> };

/** { kind } */
export async function PATCH(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  if (!body) return jsonError("Invalid request body.", 400);
  return reply(await changeComment(loaded.space, (await context.params).commentId, body));
}

export async function DELETE(_request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  return reply(await removeComment(loaded.space, (await context.params).commentId));
}
