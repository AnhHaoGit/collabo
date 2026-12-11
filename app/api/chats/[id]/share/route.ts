import { jsonError } from "@/lib/api-response";
import { readJson } from "@/lib/campaign-api";
import { loadConversation, type ChatRouteContext } from "@/lib/chat-api";
import { saveShared, shareSnapshot } from "@/lib/chat-share";
import type { ShareKind } from "@/lib/chat-types";
import { sendMessage } from "@/lib/db/chats";

const KINDS: ShareKind[] = ["event", "todo", "note"];

/**
 * Quick create from the chat: { kind, item }. Saves the item to your own
 * planner and posts a card others can save to theirs.
 */
export async function POST(request: Request, context: ChatRouteContext) {
  const loaded = await loadConversation(context);
  if (!loaded.ok) return loaded.response;
  const body = await readJson<{ kind?: unknown; item?: unknown }>(request);
  const kind = body?.kind as ShareKind;
  if (!KINDS.includes(kind) || !body?.item || typeof body.item !== "object") return jsonError("Pick what to create.", 422);
  const item = body.item as Record<string, unknown>;

  const snapshot = shareSnapshot(kind, item);
  if (!snapshot.ok) return jsonError(snapshot.error, 422);

  const sent = await sendMessage(loaded.conversation, loaded.viewer.id, { share: { kind, data: snapshot.data } });
  if (!sent.ok) return jsonError(sent.error, sent.status);

  const reminder = item.reminder && typeof item.reminder === "object" ? (item.reminder as { offsetMinutes: number | null; email: boolean; toast: boolean }) : null;
  const saved = await saveShared(
    loaded.viewer.id,
    { kind, data: snapshot.data, savedBy: [loaded.viewer.id] },
    { conversationId: String(loaded.conversation._id), messageId: sent.value.id },
    reminder,
  );
  if (!saved.ok) return jsonError(saved.error, 422);
  return Response.json({ message: sent.value, item: saved.value }, { status: 201 });
}
