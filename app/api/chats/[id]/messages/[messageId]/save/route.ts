import { jsonError } from "@/lib/api-response";
import { readJson } from "@/lib/campaign-api";
import { loadConversation, type MessageRouteContext } from "@/lib/chat-api";
import { saveShared } from "@/lib/chat-share";
import { findMessage, updateMessage } from "@/lib/db/chats";

/** Saves a shared event, to-do or note into your own planner. Body: { reminder? }. */
export async function POST(request: Request, context: MessageRouteContext) {
  const loaded = await loadConversation(context);
  if (!loaded.ok) return loaded.response;
  const { messageId } = await context.params;
  const message = await findMessage(loaded.conversation, messageId);
  if (!message?.share || message.deletedAt) return jsonError("There is nothing to save here.", 404);
  if (message.share.savedBy.map(String).includes(loaded.viewer.id)) {
    return jsonError("This is already saved to your planner.", 409);
  }

  const body = (await readJson<{ reminder?: unknown }>(request)) ?? {};
  const reminder =
    body.reminder && typeof body.reminder === "object"
      ? (body.reminder as { offsetMinutes: number | null; email: boolean; toast: boolean })
      : null;

  const saved = await saveShared(
    loaded.viewer.id,
    message.share,
    { conversationId: String(loaded.conversation._id), messageId },
    reminder,
  );
  if (!saved.ok) return jsonError(saved.error, 422);

  const updated = await updateMessage(loaded.conversation, loaded.viewer.id, messageId, { action: "saved" });
  return Response.json({ item: saved.value, message: updated.ok ? updated.value : null }, { status: 201 });
}
