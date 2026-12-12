import { after } from "next/server";
import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { awarenessOf, readDueBrands, saveSignal } from "@/lib/db/campaign-awareness";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const result = await awarenessOf(loaded.space);
  /* A brand account that was just added is read right away. */
  if (result.ok && result.value.accounts.some((account) => account.status === "pending")) {
    after(() => readDueBrands({ brandId: loaded.space.campaign.brandId, limit: 5 }).catch((error) => console.error("[brands]", error)));
  }
  return reply(result);
}

/** { kind, day, value } */
export async function POST(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  if (!body) return jsonError("Invalid request body.", 400);
  return reply(await saveSignal(loaded.space, body), "item", 201);
}
