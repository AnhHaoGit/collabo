import { jsonError } from "@/lib/api-response";
import { chatViewer } from "@/lib/chat-api";
import { searchPeople } from "@/lib/db/chats";

/** People to message or add to a group. Company pages are not people. */
export async function GET(request: Request) {
  const viewer = await chatViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const query = new URL(request.url).searchParams.get("q") ?? "";
  return Response.json({ items: await searchPeople(viewer.id, query) });
}
