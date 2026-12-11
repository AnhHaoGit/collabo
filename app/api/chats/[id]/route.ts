import { jsonError } from "@/lib/api-response";
import { readJson } from "@/lib/campaign-api";
import { loadConversation, type ChatRouteContext } from "@/lib/chat-api";
import { conversationDetail, findConversation, pinnedMessages, removeMember, updateGroup, updateMyPrefs } from "@/lib/db/chats";

export async function GET(_request: Request, context: ChatRouteContext) {
  const loaded = await loadConversation(context);
  if (!loaded.ok) return loaded.response;
  const [conversation, pinned] = await Promise.all([
    conversationDetail(loaded.conversation, loaded.viewer.id),
    pinnedMessages(loaded.conversation),
  ]);
  return Response.json({ conversation, pinned, me: loaded.viewer.id });
}

/** { name, avatarUrl } for groups; { muteMinutes, pinned } for yourself. */
export async function PATCH(request: Request, context: ChatRouteContext) {
  const loaded = await loadConversation(context);
  if (!loaded.ok) return loaded.response;
  const body = await readJson(request);
  if (!body) return jsonError("The request was not readable.");
  const { conversation, viewer } = loaded;

  if ("name" in body || "avatarUrl" in body) {
    const result = await updateGroup(conversation, viewer.id, body);
    if (!result.ok) return jsonError(result.error, result.status);
  }
  if ("muteMinutes" in body || "pinned" in body) {
    const result = await updateMyPrefs(conversation, viewer.id, body);
    if (!result.ok) return jsonError(result.error, result.status);
  }
  const fresh = await findConversation(String(conversation._id), viewer.id);
  return Response.json({ conversation: fresh ? await conversationDetail(fresh, viewer.id) : null });
}

/** Leave a group. */
export async function DELETE(_request: Request, context: ChatRouteContext) {
  const loaded = await loadConversation(context);
  if (!loaded.ok) return loaded.response;
  const result = await removeMember(loaded.conversation, loaded.viewer.id, loaded.viewer.id);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ ok: true });
}
