import { jsonError } from "@/lib/api-response";
import { currentViewer } from "@/lib/campaign-api";
import { homeData } from "@/lib/db/home";

/** Everything on the home page, for the signed-in member. */
export async function GET() {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  return Response.json(await homeData(viewer));
}
