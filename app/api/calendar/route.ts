import { jsonError } from "@/lib/api-response";
import { currentViewer, readJson } from "@/lib/campaign-api";
import { createEvent, listEvents } from "@/lib/db/planner";

function parseDate(value: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Events that overlap ?from=&to=, or every event when both are missing. */
export async function GET(request: Request) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const url = new URL(request.url);
  const items = await listEvents(viewer.id, parseDate(url.searchParams.get("from")), parseDate(url.searchParams.get("to")));
  return Response.json({ items });
}

export async function POST(request: Request) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const body = await readJson(request);
  if (!body) return jsonError("The request was not readable.");
  const result = await createEvent(viewer.id, body);
  if (!result.ok) return jsonError(result.error, 422);
  return Response.json({ item: result.value }, { status: 201 });
}
