import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { addAssets, listAssets } from "@/lib/db/workspace";

type Context = { params: Promise<{ id: string }> };

/** ?category=work|payment|proof|file. Without it: everything except files. */
export async function GET(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  return Response.json({ items: await listAssets(loaded.space, new URL(request.url).searchParams.get("category")) });
}

/** { category, files: [{url,name,size,mime}], caption, amount?, currency?, payeeId?, paidOn?, reference? } */
export async function POST(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  if (!body) return jsonError("Invalid request body.", 400);
  return reply(await addAssets(loaded.space, body), "items", 201);
}
