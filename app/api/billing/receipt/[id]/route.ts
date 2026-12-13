import { jsonError } from "@/lib/api-response";
import { receiptOf } from "@/lib/db/billing";
import { getCurrentUser } from "@/lib/session";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return jsonError("You need to sign in first.", 401);
  const bill = await receiptOf(user, (await context.params).id);
  return bill ? Response.json({ item: bill }) : jsonError("We couldn't find this receipt.", 404);
}
