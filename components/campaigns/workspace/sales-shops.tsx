"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { CircleAlert, Copy, RefreshCw } from "lucide-react";
import { Modal, Toggle } from "@/components/campaigns/controls";
import { api, errorText } from "@/components/planner/shared";
import { timeAgo } from "@/components/files/shared";
import { longDay } from "@/components/campaigns/workspace/charts";
import type { FormProps } from "@/components/campaigns/workspace/sales-forms";
import { SHOP_KINDS, SHOP_LABEL, SHOP_LIMITS, SHOP_RETURN, type ShopConnection, type ShopKind, type ShopReturn, type ShopsView } from "@/lib/shop-types";
import type { SalesProduct } from "@/lib/sales-types";
import { useCampaignPlace } from "@/components/campaigns/money";
import { exampleAmount } from "@/lib/money";
import { dayIn } from "@/lib/zone";

const ABOUT: Record<ShopKind, string> = {
  tiktok: "Reads orders every 3 hours. The creator comes from TikTok's own affiliate report, so add each creator's TikTok username in Creator codes.",
  shopee: "Reads orders every 3 hours. The creator comes from Shopee's affiliate report, so add each creator's Shopee affiliate name in Creator codes.",
  website: "Your website sends each order with a key. The creator comes from the discount code, or from the tracking link.",
};

/** Says how it went after coming back from the shop's own page. */
export function useShopReturn() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get("shop");
    if (!result) return;
    url.searchParams.delete("shop");
    window.history.replaceState(window.history.state, "", url);
    if (result === "connected") toast.success("Shop connected. Reading its orders now…");
    else toast.error(SHOP_RETURN[result as ShopReturn] ?? SHOP_RETURN.failed);
  }, []);
}


const dayAgo = (zone: string, days: number) => dayIn(zone, new Date(Date.now() - days * 86_400_000));

function example(hookUrl: string, product: string, code: string, day: string, amount: number): string {
  const order = { id: "WEB-1001", date: day, status: "delivered", code, items: [{ name: product, quantity: 2, amount }] };
  return `curl -X POST ${hookUrl} \\\n  -H "Authorization: Bearer YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify({ orders: [order] }, null, 2).replace(/'/g, "’")}'`;
}

const copy = (text: string, done: string) => navigator.clipboard.writeText(text).then(() => toast.success(done), () => toast.error("Could not copy."));

function Matches({ shop, products, busy, onSave }: { shop: ShopConnection; products: SalesProduct[]; busy: boolean; onSave: (matches: { name: string; productId: string }[]) => void }) {
  const [draft, setDraft] = useState<Record<string, string>>({});
  if (!shop.unmatched.length) return null;
  const ready = Object.entries(draft).filter(([, productId]) => productId);
  return (
    <div className="mt-3 border-t border-line pt-3">
      <p className="text-[12.5px] font-semibold text-ink">Which products are these?</p>
      <p className="text-[11.5px] text-ink-soft">Their orders are left out until you pick one.</p>
      <ul className="mt-2 grid max-h-60 gap-2 overflow-y-auto">
        {shop.unmatched.map((name) => (
          <li key={name} className="grid gap-1.5 sm:grid-cols-2 sm:items-center">
            <span className="break-words text-[12.5px] text-ink">{name}</span>
            <select className="field !py-2 !text-[12.5px]" aria-label={`Campaign product for ${name}`} value={draft[name] ?? ""} onChange={(event) => setDraft({ ...draft, [name]: event.target.value })}>
              <option value="">Not picked yet</option>
              {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
              <option value="none">Not in this campaign</option>
            </select>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-primary btn-sm mt-3" disabled={busy || !ready.length} onClick={() => onSave(ready.map(([name, productId]) => ({ name, productId: productId === "none" ? "" : productId })))}>Save products</button>
    </div>
  );
}

export function ShopsForm({ url, view, onClose, onSaved }: FormProps) {
  const { currency, zone } = useCampaignPlace();
  const [data, setData] = useState<ShopsView | null>(null);
  const [failed, setFailed] = useState("");
  const [from, setFrom] = useState(dayAgo(zone, 30));
  const [keep, setKeep] = useState(false);
  const [busy, setBusy] = useState("");
  const [key, setKey] = useState("");

  const load = useCallback(async () => {
    try {
      setData((await api<{ item: ShopsView }>(`${url}/shops`)).item);
      setFailed("");
    } catch (err) {
      setFailed(errorText(err));
    }
  }, [url]);

  useEffect(() => {
    async function run() {
      await load();
    }
    void run();
  }, [load]);

  const reading = data?.shops.some((shop) => shop.reading) ?? false;
  useEffect(() => {
    if (!reading) return;
    const timer = setInterval(() => void load(), 4000);
    return () => {
      clearInterval(timer);
      void onSaved();
    };
  }, [reading, load, onSaved]);

  async function act(name: string, work: () => Promise<void>) {
    setBusy(name);
    try {
      await work();
    } catch (err) {
      toast.error(errorText(err));
    }
    setBusy("");
  }

  const connect = (kind: ShopKind) => act(kind, async () => {
    if (kind === "website" && data?.shops.some((shop) => shop.kind === "website") && !window.confirm("Make a new key? The old key stops working at once.")) return;
    const { item } = await api<{ item: { url?: string; key?: string } }>(`${url}/shops`, { method: "POST", json: { kind, from, keepOthers: data?.shops.find((shop) => shop.kind === kind)?.keepOthers ?? keep } });
    if (item.url) {
      window.location.assign(item.url);
      return;
    }
    setKey(item.key ?? "");
    await load();
  });
  const change = (kind: ShopKind, json: object, done: string) => act(kind, async () => {
    await api(`${url}/shops/${kind}`, { method: "PATCH", json });
    toast.success(done);
    await load();
  });
  const remove = (kind: ShopKind) => act(kind, async () => {
    if (!window.confirm(`Disconnect ${SHOP_LABEL[kind]}? Orders that were already read stay in the list.`)) return;
    await api(`${url}/shops/${kind}`, { method: "DELETE" });
    if (kind === "website") setKey("");
    toast.success("Shop disconnected.");
    await load();
  });

  const product = view.products[0]?.name ?? "Product name";
  const code = view.partners.flatMap((partner) => partner.codes)[0] ?? "CREATOR10";

  /* Orders may have come in while this was open. */
  function close() {
    if (busy) return;
    if (data?.shops.length) void onSaved();
    onClose();
  }

  return (
    <Modal open size="lg" onClose={close} title="Connect shops" description="Orders come in by themselves. Collabo can only read them, and never keeps a buyer's name, phone or address." footer={<button type="button" className="btn btn-secondary" onClick={close}>Close</button>}>
      {!data ? <p className="text-[13px] text-ink-soft" role="status">{failed || "Loading…"}</p> : (
        <div className="grid gap-4">
          {SHOP_KINDS.map((kind) => {
            const shop = data.shops.find((item) => item.kind === kind);
            const ready = data.ready.includes(kind);
            return (
              <section key={kind} className="min-w-0 rounded-2xl border border-line bg-cream/50 p-4" aria-label={SHOP_LABEL[kind]}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-[14px] font-semibold text-ink">{SHOP_LABEL[kind]}{shop && kind !== "website" ? <span className="font-normal text-ink-soft"> · {shop.name}</span> : null}</h4>
                  <span className={`text-[12px] font-medium ${shop && !shop.error ? "text-success" : "text-ink-faint"}`}>{shop ? (shop.reading ? "Reading orders…" : shop.error ? "Needs a look" : "Connected") : ready ? "Not connected" : "Not available yet"}</span>
                </div>
                <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{ready ? ABOUT[kind] : `The team that runs Collabo has to register an app with ${SHOP_LABEL[kind]} first. Until then, import the order file.`}</p>

                {shop ? (
                  <>
                    <p className="mt-2 text-[12px] text-ink-faint">{shop.lastAt ? `Last orders ${timeAgo(shop.lastAt)}` : "No orders read yet"}{kind === "website" ? "" : ` · orders since ${longDay(shop.from)}`}</p>
                    {shop.error ? <p role="alert" className="mt-2 flex items-start gap-2 text-[12.5px] text-danger"><CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {shop.error}</p> : null}
                    <div className="mt-3"><Toggle checked={shop.keepOthers} onChange={(next) => void change(kind, { keepOthers: next }, "Saved.")} label="Count orders without a creator" hint="Turn this on only if every sale of these products comes from the campaign." /></div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {kind === "website" ? null : <button type="button" className="btn btn-secondary btn-sm" disabled={Boolean(busy) || shop.reading} onClick={() => void change(kind, { read: true }, "Reading the orders…")}><RefreshCw className={`h-3.5 w-3.5 ${shop.reading ? "animate-spin" : ""}`} /> Read now</button>}
                      {kind === "website" || shop.error ? <button type="button" className="btn btn-secondary btn-sm" disabled={Boolean(busy)} onClick={() => void connect(kind)}>{kind === "website" ? "New key" : "Connect again"}</button> : null}
                      <button type="button" className="btn btn-secondary btn-sm" disabled={Boolean(busy)} onClick={() => void remove(kind)}>Disconnect</button>
                    </div>
                    <Matches key={shop.unmatched.join("\n")} shop={shop} products={view.products} busy={Boolean(busy)} onSave={(matches) => void change(kind, { matches }, kind === "website" ? "Saved. Send those orders again." : "Saved. Reading the orders again…")} />
                  </>
                ) : ready ? (
                  <div className="mt-3 grid gap-3">
                    {kind === "website" ? null : <label className="grid gap-1.5 sm:max-w-56"><span className="field-label">Orders since</span><input type="date" className="field" min={dayAgo(zone, SHOP_LIMITS.historyDays)} max={dayAgo(zone, 0)} value={from} onChange={(event) => setFrom(event.target.value)} /></label>}
                    <Toggle checked={keep} onChange={setKeep} label="Count orders without a creator" hint="Turn this on only if every sale of these products comes from the campaign." />
                    <button type="button" className="btn btn-primary btn-sm justify-self-start" disabled={Boolean(busy)} onClick={() => void connect(kind)}>{kind === "website" ? "Make a key" : `Connect ${SHOP_LABEL[kind]}`}</button>
                  </div>
                ) : null}

                {kind === "website" && key ? (
                  <div className="mt-3 rounded-2xl border border-line bg-white p-3">
                    <p className="text-[12.5px] font-semibold text-ink">Copy this key now. It is shown only once.</p>
                    <div className="mt-2 flex items-center gap-2"><code className="min-w-0 flex-1 break-all text-[12px] text-ink">{key}</code><button type="button" className="icon-button shrink-0" aria-label="Copy the key" onClick={() => void copy(key, "Key copied.")}><Copy className="h-4 w-4" /></button></div>
                    <p className="mt-2 text-[11.5px] text-ink-soft">Keep it on your server. Never put it in the pages of your website.</p>
                  </div>
                ) : null}
                {kind === "website" && shop ? (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-[12.5px] font-medium text-ink-soft">How to send orders</summary>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-[12px] leading-relaxed text-ink-soft">
                      <li>Send an order when it is placed, and again when its status changes. The same id replaces the old one.</li>
                      <li><strong>status</strong>: pending, delivered, returned or cancelled.</li>
                      <li><strong>amount</strong>: what the buyer pays for all units of that item, in {currency}.</li>
                      <li><strong>code</strong>: the discount code. Without one, send the <code>utm_content</code> value of the page the buyer first opened. Tracking links add it.</li>
                    </ul>
                    <pre className="mt-2 overflow-x-auto rounded-2xl border border-line bg-white p-3 text-[11.5px] leading-relaxed text-ink">{example(data.hookUrl, product, code, dayAgo(zone, 0), exampleAmount(19.9, currency))}</pre>
                    <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={() => void copy(example(data.hookUrl, product, code, dayAgo(zone, 0), exampleAmount(19.9, currency)), "Example copied.")}><Copy className="h-3.5 w-3.5" /> Copy example</button>
                  </details>
                ) : null}
              </section>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
