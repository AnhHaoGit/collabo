import { jsonError } from "@/lib/api-response";
import { readJson } from "@/lib/campaign-api";
import { loadConversation, type ChatRouteContext } from "@/lib/chat-api";
import { addMembers, removeMember, setMemberRole } from "@/lib/db/chats";

export async function POST(request: Request, context: ChatRouteContext) {
  const loaded = await loadConversation(context);
  if (!loaded.ok) return loaded.response;
  const body = await readJson<{ userIds?: unknown }>(request);
  const userIds = Array.isArray(body?.userIds) ? body.userIds.filter((id): id is string => typeof id === "string") : [];
  if (!userIds.length) return jsonError("Pick people to add.", 422);
  const result = await addMembers(loaded.conversation, loaded.viewer.id, userIds);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ added: result.value });
}

export async function PATCH(request: Request, context: ChatRouteContext) {
  const loaded = await loadConversation(context);
  if (!loaded.ok) return loaded.response;
  const body = await readJson<{ userId?: unknown; role?: unknown }>(request);
  if (!body || typeof body.userId !== "string") return jsonError("Pick a member.", 422);
  const result = await setMemberRole(loaded.conversation, loaded.viewer.id, body.userId, body.role);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ ok: true });
}

export async function DELETE(request: Request, context: ChatRouteContext) {
  const loaded = await loadConversation(context);
  if (!loaded.ok) return loaded.response;
  const userId = new URL(request.url).searchParams.get("userId") ?? "";
  if (!userId) return jsonError("Pick a member.", 422);
  const result = await removeMember(loaded.conversation, loaded.viewer.id, userId);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ ok: true });
}
