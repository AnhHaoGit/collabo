import { jsonError } from "@/lib/api-response";
import { readJson } from "@/lib/campaign-api";
import { billingView, buyPlan, changePlan, payDue } from "@/lib/db/billing";
import { getCurrentUser } from "@/lib/session";
import { reply } from "@/lib/workspace-api";

const SIGN_IN = "You need to sign in first.";

/** Plans, fees, payments and held money of the signed-in member. */
export async function GET() {
  const user = await getCurrentUser();
  return user ? Response.json(await billingView(user)) : jsonError(SIGN_IN, 401);
}

/** { account, interval } buys or extends Pro. { bill } pays a fee. Answers with the address of the checkout. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(SIGN_IN, 401);
  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");
  return reply(typeof body.bill === "string" ? await payDue(user, body.bill) : await buyPlan(user, body));
}

/** { account, action } cancels, resumes or switches a plan, or turns the Spotlight on and off. */
export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(SIGN_IN, 401);
  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");
  return reply(await changePlan(user, body));
}
