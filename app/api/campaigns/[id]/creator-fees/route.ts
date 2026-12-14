import { listCreatorFees, payCreatorFees } from "@/lib/db/creator-fees";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";

type Context = { params: Promise<{ id: string }> };

/** What the campaign pays Collabo for its creators, and the invoices. Brand team only. */
export async function GET(_request: Request, context: Context) {
  const loaded = await loadSpace(context);
  return loaded.ok ? reply(await listCreatorFees(loaded.space)) : loaded.response;
}

/** { creatorIds } pays for them and answers with the invoice. */
export async function POST(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  return reply(await payCreatorFees(loaded.space, (await bodyOf(request)) ?? {}));
}
