import { jsonError } from "@/lib/api-response";
import { currentViewer, readJson } from "@/lib/campaign-api";
import { createContract, createDocument, listDocuments } from "@/lib/db/documents";

/** Files the signed-in member owns or that were shared with them. */
export async function GET() {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  return Response.json({ documents: await listDocuments(viewer.id) });
}

/** { kind: "doc" | "sheet", template, title, campaignId?, fillFrom? } or { kind: "contract", campaignId, pairType, otherId, … } */
export async function POST(request: Request) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.", 400);
  const result =
    body.kind === "contract"
      ? await createContract(viewer, {
          campaignId: body.campaignId,
          pairType: body.pairType,
          otherId: body.otherId,
          mySignerId: body.mySignerId,
          otherSignerId: body.otherSignerId,
          title: body.title,
          blank: body.blank,
        })
      : await createDocument(viewer, { kind: body.kind, template: body.template, title: body.title, campaignId: body.campaignId, campaignAccess: body.campaignAccess, fillFrom: body.fillFrom });
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ id: result.value }, { status: 201 });
}
