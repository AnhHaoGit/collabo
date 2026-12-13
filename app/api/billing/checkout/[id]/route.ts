import { jsonError } from "@/lib/api-response";
import { readJson } from "@/lib/campaign-api";
import { payTest, readCheckout } from "@/lib/db/billing";
import { getCurrentUser } from "@/lib/session";
import { reply } from "@/lib/workspace-api";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return jsonError("You need to sign in first.", 401);
  const bill = await readCheckout(user, (await context.params).id);
  return bill ? Response.json({ item: bill }) : jsonError("We couldn't find this payment.", 404);
}

/** The practice checkout: { card: "works" | "declined" } */
export async function POST(request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return jsonError("You need to sign in first.", 401);
  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");
  return reply(await payTest(user, (await context.params).id, body));
}
