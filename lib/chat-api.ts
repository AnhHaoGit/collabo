import { jsonError } from "@/lib/api-response";
import { findConversation, type ConversationDocument } from "@/lib/db/chats";
import { getCurrentUser } from "@/lib/session";

export type ChatViewer = { id: string; username: string };
export type ChatRouteContext = { params: Promise<{ id: string }> };
export type MessageRouteContext = { params: Promise<{ id: string; messageId: string }> };

export async function chatViewer(): Promise<ChatViewer | null> {
  const user = await getCurrentUser();
  return user ? { id: user.id, username: user.username } : null;
}

type Loaded =
  | { ok: true; viewer: ChatViewer; conversation: ConversationDocument }
  | { ok: false; response: Response };

/** Signed-in member plus a conversation they belong to. */
export async function loadConversation(context: { params: Promise<{ id: string }> }): Promise<Loaded> {
  const viewer = await chatViewer();
  if (!viewer) return { ok: false, response: jsonError("You need to sign in first.", 401) };
  const { id } = await context.params;
  const conversation = await findConversation(id, viewer.id);
  if (!conversation) return { ok: false, response: jsonError("We couldn't find this chat.", 404) };
  return { ok: true, viewer, conversation };
}
