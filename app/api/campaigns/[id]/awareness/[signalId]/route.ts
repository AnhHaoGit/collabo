import { loadSpace, reply } from "@/lib/workspace-api";
import { removeSignal } from "@/lib/db/campaign-awareness";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; signalId: string }> }) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  return reply(await removeSignal(loaded.space, (await context.params).signalId));
}
