import { jsonError } from "@/lib/api-response";
import { currentViewer, readJson } from "@/lib/campaign-api";
import { clearCompletedTodos, createTodo, listTodos } from "@/lib/db/planner";

export async function GET() {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  return Response.json({ items: await listTodos(viewer.id) });
}

export async function POST(request: Request) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const body = await readJson(request);
  if (!body) return jsonError("The request was not readable.");
  const result = await createTodo(viewer.id, body);
  if (!result.ok) return jsonError(result.error, 422);
  return Response.json({ item: result.value }, { status: 201 });
}

/** Clears every completed to-do. */
export async function DELETE() {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  return Response.json({ removed: await clearCompletedTodos(viewer.id) });
}
