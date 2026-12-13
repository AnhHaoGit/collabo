import { jsonError } from "@/lib/api-response";
import { listPayouts, startPayout } from "@/lib/db/billing";
import { getCurrentUser } from "@/lib/session";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";

type Context = { params: Promise<{ id: string }> };

/** Money paid through Collabo in this campaign. */
export async function GET(_request: Request, context: Context) {
  const loaded = await loadSpace(context);
  return loaded.ok ? Response.json({ items: await listPayouts(loaded.space) }) : loaded.response;
}

/** { payeeId, amount, note, release } answers with the address of the checkout. */
export async function POST(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const [user, body] = await Promise.all([getCurrentUser(), bodyOf(request)]);
  if (!user || !body) return jsonError("Invalid request body.");
  return reply(await startPayout(loaded.space, user, body));
}
