import { loadSpace, reply } from "@/lib/workspace-api";
import { removeImport } from "@/lib/db/campaign-sales";

/** Takes back every order that came from one file. */
export async function DELETE(_request: Request, context: { params: Promise<{ id: string; importId: string }> }) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  return reply(await removeImport(loaded.space, (await context.params).importId));
}
