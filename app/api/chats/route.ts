import { jsonError } from "@/lib/api-response";
import { readJson } from "@/lib/campaign-api";
import { chatViewer } from "@/lib/chat-api";
import { createGroup, listConversations, unreadTotal } from "@/lib/db/chats";

/** Your chats, newest first. `?unread=1` returns only the unread total. */
export async function GET(request: Request) {
  const viewer = await chatViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  if (new URL(request.url).searchParams.get("unread")) {
    return Response.json({ unread: await unreadTotal(viewer.id) });
  }
  return Response.json({ items: await listConversations(viewer.id), me: viewer.id });
}

/** New group: { name, memberIds }. */
export async function POST(request: Request) {
  const viewer = await chatViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const body = await readJson<{ name?: unknown; memberIds?: unknown }>(request);
  if (!body) return jsonError("The request was not readable.");
  const memberIds = Array.isArray(body.memberIds) ? body.memberIds.filter((id): id is string => typeof id === "string") : [];
  const result = await createGroup(viewer.id, typeof body.name === "string" ? body.name : "", memberIds);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ id: result.value }, { status: 201 });
}
