import { jsonError } from "@/lib/api-response";
import { takeWebsiteOrders } from "@/lib/db/campaign-shops";
import { reply } from "@/lib/workspace-api";

const MAX_BYTES = 500_000;

/** A brand's website sends its orders here, with the key made in the Sales tab. */
export async function POST(request: Request) {
  const key = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1] ?? "";
  if (!key) return jsonError("Send the key as “Authorization: Bearer …”.", 401);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return jsonError("Send fewer orders at a time.", 413);
  const raw = await request.text();
  if (raw.length > MAX_BYTES) return jsonError("Send fewer orders at a time.", 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError("The body is not valid JSON.", 400);
  }
  return reply(await takeWebsiteOrders(key, body), "result");
}
