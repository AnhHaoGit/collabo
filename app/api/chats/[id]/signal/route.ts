import { readJson } from "@/lib/campaign-api";
import { loadConversation, type ChatRouteContext } from "@/lib/chat-api";
import { markRead, signalTyping } from "@/lib/db/chats";

/** { kind: "read" } marks the chat read; { kind: "typing" } shows "typing…" to others. */
export async function POST(request: Request, context: ChatRouteContext) {
  const loaded = await loadConversation(context);
  if (!loaded.ok) return loaded.response;
  const body = await readJson<{ kind?: unknown }>(request);
  if (body?.kind === "typing") await signalTyping(loaded.conversation, loaded.viewer.id, loaded.viewer.username);
  else await markRead(loaded.conversation, loaded.viewer.id);
  return Response.json({ ok: true });
}
