import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { readWithAi } from "@/lib/db/sales-reads";

type Context = { params: Promise<{ id: string }> };

/** The AI reads part of an order or cost file. Nothing of it is saved. */
export async function POST(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  return body ? reply(await readWithAi(loaded.space, body)) : jsonError("Invalid request body.", 400);
}
