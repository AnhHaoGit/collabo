import { loadSpace, reply } from "@/lib/workspace-api";
import { removePost } from "@/lib/db/campaign-posts";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; postId: string }> }) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  return reply(await removePost(loaded.space, (await context.params).postId));
}
