import { jsonError } from "@/lib/api-response";
import { currentViewer, readJson } from "@/lib/campaign-api";
import { contractAction } from "@/lib/db/documents";

/** { action: send | sign | request_changes | withdraw | cancel | set_signer | amend, … } */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.", 400);
  const result = await contractAction((await context.params).id, viewer, body);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json(result.value);
}
