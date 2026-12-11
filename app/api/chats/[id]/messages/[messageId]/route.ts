import { jsonError } from "@/lib/api-response";
import { readJson } from "@/lib/campaign-api";
import { loadConversation, type MessageRouteContext } from "@/lib/chat-api";
import { unsendMessage, updateMessage } from "@/lib/db/chats";

/** { action: edit | react | vote | addOption | closePoll | pin | unpin }. */
export async function PATCH(request: Request, context: MessageRouteContext) {
  const loaded = await loadConversation(context);
  if (!loaded.ok) return loaded.response;
  const body = await readJson(request);
  if (!body) return jsonError("The request was not readable.");
  const { messageId } = await context.params;
  const result = await updateMessage(loaded.conversation, loaded.viewer.id, messageId, body);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ message: result.value });
}

/** Unsend your own message. */
export async function DELETE(_request: Request, context: MessageRouteContext) {
  const loaded = await loadConversation(context);
  if (!loaded.ok) return loaded.response;
  const { messageId } = await context.params;
  const result = await unsendMessage(loaded.conversation, loaded.viewer.id, messageId);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ message: result.value });
}
