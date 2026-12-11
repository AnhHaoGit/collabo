import { jsonError } from "@/lib/api-response";
import { currentViewer } from "@/lib/campaign-api";
import { syncDocument } from "@/lib/db/documents";
import { getCurrentUser } from "@/lib/session";

/** ?rev=N → { rev, view (only when changed), present } — polled while a file is open. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const user = await getCurrentUser();
  const rev = Number(new URL(request.url).searchParams.get("rev") ?? "0");
  const result = await syncDocument((await context.params).id, { ...viewer, avatarUrl: user?.avatarUrl ?? "" }, rev);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json(result.value);
}
