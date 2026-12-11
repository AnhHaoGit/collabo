import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { createShared, listShared, postable, type PlannerKind } from "@/lib/db/workspace";

type Context = { params: Promise<{ id: string; kind: string }> };

const KINDS: PlannerKind[] = ["notes", "todos", "events"];

async function kindOf(context: Context): Promise<PlannerKind | null> {
  const { kind } = await context.params;
  return (KINDS as string[]).includes(kind) ? (kind as PlannerKind) : null;
}

/** Shared notes, to-dos or events. ?postable=1 lists the viewer's own items that can be posted here. */
export async function GET(request: Request, context: Context) {
  const kind = await kindOf(context);
  if (!kind) return jsonError("Not found.", 404);
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  if (new URL(request.url).searchParams.get("postable")) return Response.json({ items: await postable(loaded.space, kind) });
  return Response.json({ items: await listShared(loaded.space, kind) });
}

/** New shared item, or { fromId } to post one from the viewer's own planner. */
export async function POST(request: Request, context: Context) {
  const kind = await kindOf(context);
  if (!kind) return jsonError("Not found.", 404);
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  if (!body) return jsonError("Invalid request body.", 400);
  return reply(await createShared(loaded.space, kind, body), "item", 201);
}
