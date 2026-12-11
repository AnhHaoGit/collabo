import { jsonError } from "@/lib/api-response";
import { currentViewer, readJson } from "@/lib/campaign-api";
import { removeChatShare, shareToChat } from "@/lib/db/documents";

type Context = { params: Promise<{ id: string }> };

/** Posts the file into a chat: { conversationId, access, note }. */
export async function POST(request: Request, context: Context) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.", 400);
  const result = await shareToChat((await context.params).id, viewer, { conversationId: body.conversationId, access: body.access, note: body.note });
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ ok: true }, { status: 201 });
}

/** ?conversationId= stops sharing with that chat. */
export async function DELETE(request: Request, context: Context) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const conversationId = new URL(request.url).searchParams.get("conversationId") ?? "";
  const result = await removeChatShare((await context.params).id, viewer, conversationId);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ ok: true });
}
