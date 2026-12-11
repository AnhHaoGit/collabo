import { jsonError } from "@/lib/api-response";
import { readJson } from "@/lib/campaign-api";
import { chatViewer } from "@/lib/chat-api";
import { openDirect } from "@/lib/db/chats";

/** Opens (or creates) the direct chat with { userId }. */
export async function POST(request: Request) {
  const viewer = await chatViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const body = await readJson<{ userId?: unknown }>(request);
  if (!body || typeof body.userId !== "string") return jsonError("Pick someone to message.", 422);
  const result = await openDirect(viewer.id, body.userId);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ id: result.value });
}
