import { jsonError } from "@/lib/api-response";
import { currentViewer, readJson } from "@/lib/campaign-api";
import { deleteDocument, duplicateDocument, getDocument, saveDocument, updateSharing } from "@/lib/db/documents";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const result = await getDocument((await context.params).id, viewer);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ document: result.value });
}

/** Autosave: { baseRev, title?, html?, sheet?, terms? }. 409 returns the latest version. */
export async function PATCH(request: Request, context: Context) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.", 400);
  const id = (await context.params).id;
  if (body.sharing && typeof body.sharing === "object") {
    const sharing = body.sharing as Record<string, unknown>;
    const result = await updateSharing(id, viewer, { campaignId: sharing.campaignId, campaignAccess: sharing.campaignAccess });
    if (!result.ok) return jsonError(result.error, result.status);
    return Response.json({ ok: true });
  }
  const result = await saveDocument(id, viewer, { baseRev: body.baseRev, title: body.title, html: body.html, sheet: body.sheet, terms: body.terms });
  if (!result.ok) {
    if ("latest" in result) return Response.json({ error: result.error, latest: result.latest }, { status: 409 });
    return jsonError(result.error, result.status);
  }
  return Response.json(result.value);
}

/** Duplicate: { action: "duplicate" } */
export async function POST(request: Request, context: Context) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const body = await readJson(request);
  if (body?.action !== "duplicate") return jsonError("Unknown action.", 422);
  const result = await duplicateDocument((await context.params).id, viewer);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ id: result.value }, { status: 201 });
}

export async function DELETE(_request: Request, context: Context) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const result = await deleteDocument((await context.params).id, viewer);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ ok: true });
}
