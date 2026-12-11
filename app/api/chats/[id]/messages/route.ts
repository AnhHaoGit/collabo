import { jsonError } from "@/lib/api-response";
import { readJson } from "@/lib/campaign-api";
import { loadConversation, type ChatRouteContext } from "@/lib/chat-api";
import { listMessages, sendMessage } from "@/lib/db/chats";

/** ?before=id (older page), ?around=id (jump), ?q= (search), ?media=1 (shared files). */
export async function GET(request: Request, context: ChatRouteContext) {
  const loaded = await loadConversation(context);
  if (!loaded.ok) return loaded.response;
  const params = new URL(request.url).searchParams;
  const result = await listMessages(loaded.conversation, {
    before: params.get("before"),
    around: params.get("around"),
    query: params.get("q"),
    media: params.get("media") === "1",
  });
  return Response.json(result);
}

export async function POST(request: Request, context: ChatRouteContext) {
  const loaded = await loadConversation(context);
  if (!loaded.ok) return loaded.response;
  const body = await readJson(request);
  if (!body) return jsonError("The request was not readable.");
  const result = await sendMessage(loaded.conversation, loaded.viewer.id, body);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ message: result.value }, { status: 201 });
}
