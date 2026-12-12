import { after } from "next/server";
import { currentViewer } from "@/lib/campaign-api";
import { finishShop, readDueShops, takeState } from "@/lib/db/campaign-shops";
import { appUrl } from "@/lib/db/notify";
import { SHOP_RETURN, type ShopReturn } from "@/lib/shop-types";
import { loadSpace } from "@/lib/workspace-api";

/** TikTok Shop and Shopee send the shop owner back here after they give permission. */
export async function GET(request: Request, context: { params: Promise<{ kind: string }> }) {
  const query = new URL(request.url).searchParams;
  const go = (path: string) => new Response(null, { status: 302, headers: { Location: appUrl(path), "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  const viewer = await currentViewer();
  if (!viewer) return go("/");
  const state = await takeState(query.get("state") ?? "", (await context.params).kind, viewer.id);
  if (!state) return go("/app/campaigns");
  const back = (result: ShopReturn | "connected") => go(`/app/campaigns/${state.campaignId}/dashboard?${new URLSearchParams({ tab: "sales", shop: result })}`);
  const loaded = await loadSpace({ params: Promise.resolve({ id: state.campaignId }) });
  if (!loaded.ok) return go("/app/campaigns");
  const code = query.get("code") ?? "";
  if (!code || code === "null") return back("declined");
  const result = await finishShop(loaded.space, state, code, query.get("shop_id") ?? "");
  if (!result.ok) {
    console.warn("[shops] could not connect:", result.error);
    return back((Object.keys(SHOP_RETURN) as ShopReturn[]).find((key) => SHOP_RETURN[key] === result.error) ?? "failed");
  }
  after(() => readDueShops({ campaignId: state.campaignId, limit: 2 }).catch((error) => console.error("[shops]", error)));
  return back("connected");
}
