import { findConversation, openDirect, sendMessage } from "@/lib/db/chats";

/** Absolute link so the chat turns it into a clickable URL. */
export function appUrl(path: string): string {
  const base = (process.env.AUTH_URL || "http://localhost:3000").replace(/\/+$/, "");
  return `${base}${path}`;
}

/**
 * Sends a direct chat message from one member to another, so requests,
 * invitations and decisions show up live with a toast. Never throws: a
 * notification failing must not undo the action it reports.
 */
export async function notifyDirect(fromId: string, toId: string, text: string): Promise<void> {
  if (!fromId || !toId || fromId === toId) return;
  try {
    const opened = await openDirect(fromId, toId);
    if (!opened.ok) return;
    const conversation = await findConversation(opened.value, fromId);
    if (!conversation) return;
    await sendMessage(conversation, fromId, { text }, true);
  } catch (error) {
    console.error("[notify] could not send the chat notice", error);
  }
}
