"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { ChevronLeft, ChevronRight, FileSpreadsheet, Search, Trash2 } from "lucide-react";
import { timeAgo } from "@/components/files/shared";
import { api, errorText } from "@/components/planner/shared";
import { ListSkeleton, PersonLine } from "@/components/campaigns/workspace/shared";
import { NoData, full, longDay } from "@/components/campaigns/workspace/charts";
import { ORDER_STATUSES, ORDER_STATUS_LABEL, SALES_LIMITS, type SalesOrder, type SalesView } from "@/lib/sales-types";
import { useCampaignPlace } from "@/components/campaigns/money";

/** Every order, newest first. People who manage sales can fix or remove one. */
export function OrderList({ url, view, creatorId, onChanged }: { url: string; view: SalesView; creatorId: string; onChanged: () => Promise<void> }) {
  const { money } = useCampaignPlace();
  const [status, setStatus] = useState("");
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<{ items: SalesOrder[]; total: number } | null>(null);
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState("");
  const query = new URLSearchParams({ page: String(page), status, search, creator: creatorId }).toString();

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(typed.trim());
      setPage(0);
    }, 350);
    return () => clearTimeout(timer);
  }, [typed]);

  /* A new view means orders changed, so the page is read again. */
  useEffect(() => {
    let current = true;
    api<{ items: SalesOrder[]; total: number }>(`${url}/orders?${query}`)
      .then((next) => {
        if (!current) return;
        setResult(next);
        setFailed("");
        /* The last order of the last page was removed. */
        if (!next.items.length && next.total) setPage(Math.ceil(next.total / SALES_LIMITS.pageSize) - 1);
      })
      .catch((err) => current && setFailed(errorText(err)));
    return () => {
      current = false;
    };
  }, [url, query, view]);

  async function act(id: string, run: () => Promise<unknown>, done: string) {
    setBusy(id);
    try {
      await run();
      await onChanged();
      toast.success(done);
    } catch (err) {
      toast.error(errorText(err));
    }
    setBusy("");
  }

  const pages = Math.max(1, Math.ceil((result?.total ?? 0) / SALES_LIMITS.pageSize));
  const edit = view.access.money;
  return (
    <section className="card min-w-0 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="section-title">Orders</h3>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <label className="relative min-w-0 flex-1 basis-44 sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input className="field !py-2 !pl-10 !text-[12.5px]" placeholder="Order, product or code" aria-label="Search orders" value={typed} onChange={(event) => setTyped(event.target.value)} />
          </label>
          <select className="field !w-auto !py-2 !text-[12.5px]" value={status} aria-label="Order status" onChange={(event) => { setStatus(event.target.value); setPage(0); }}>
            <option value="">Every status</option>
            {ORDER_STATUSES.map((item) => <option key={item} value={item}>{ORDER_STATUS_LABEL[item]}</option>)}
          </select>
        </div>
      </div>

      <div className="mt-4">
        {failed ? <p role="alert" className="alert alert-error">{failed}</p> : !result ? <ListSkeleton /> : !result.items.length ? <NoData title="No orders match" text="Try another status or search." /> : (
          <ul className="divide-y divide-line">
            {result.items.map((order) => (
              <li key={order.id} className={`grid items-center gap-x-2 gap-y-2.5 py-3.5 first:pt-0 last:pb-0 xl:gap-4 ${edit ? "grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] xl:grid-cols-[minmax(0,1fr)_9rem_10rem_9rem_auto]" : "grid-cols-[minmax(0,1fr)_auto] xl:grid-cols-[minmax(0,1fr)_9rem_10rem_9rem]"}`}>
                <div className="col-span-full min-w-0 xl:col-auto">
                  <p className="truncate text-[13px] font-medium text-ink" title={order.productLabel}>{order.productLabel}</p>
                  <p className="mt-0.5 break-words text-[11.5px] leading-relaxed text-ink-faint">
                    {longDay(order.day)} · {order.channel} · {order.orderNo ? `#${order.orderNo}` : `${full(order.orders)} order${order.orders === 1 ? "" : "s"} by hand`}{order.code ? ` · ${order.code}` : ""}
                  </p>
                </div>
                <p className="col-span-full flex items-baseline gap-2 xl:col-auto xl:block xl:text-right"><span className="block text-[13px] font-semibold tabular-nums text-ink">{money(order.revenue)}</span><span className="text-[11.5px] text-ink-faint">{full(order.units)} unit{order.units === 1 ? "" : "s"}</span></p>
                {edit ? (
                  <>
                    <select className="field !py-2 !text-[12.5px]" value={order.creator?.id ?? ""} disabled={busy === order.id} aria-label={`Creator of ${order.orderNo || order.productLabel}`} onChange={(event) => act(order.id, () => api(`${url}/orders/${order.id}`, { method: "PATCH", json: { creatorId: event.target.value } }), "Order updated.")}>
                      <option value="">No creator</option>
                      {view.creators.map((creator) => <option key={creator.id} value={creator.id}>{creator.username}</option>)}
                    </select>
                    <select className="field !py-2 !text-[12.5px]" value={order.status} disabled={busy === order.id} aria-label={`Status of ${order.orderNo || order.productLabel}`} onChange={(event) => act(order.id, () => api(`${url}/orders/${order.id}`, { method: "PATCH", json: { status: event.target.value } }), "Order updated.")}>
                      {ORDER_STATUSES.map((item) => <option key={item} value={item}>{ORDER_STATUS_LABEL[item]}</option>)}
                    </select>
                    <button
                      type="button"
                      className="icon-button justify-self-end"
                      disabled={busy === order.id}
                      aria-label={`Remove order ${order.orderNo || order.productLabel}`}
                      title="Remove this order"
                      onClick={() => { if (window.confirm(order.orderNo ? `Remove order ${order.orderNo} with all of its products?` : "Remove these orders?")) void act(order.id, () => api(`${url}/orders/${order.id}`, { method: "DELETE" }), "Order removed."); }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <span className="min-w-0">{order.creator ? <PersonLine person={order.creator} /> : <span className="text-[12px] text-ink-faint">No creator</span>}</span>
                    <span className="text-[12.5px] text-ink-soft">{ORDER_STATUS_LABEL[order.status]}</span>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {pages > 1 ? (
        <div className="mt-4 flex items-center justify-end gap-2 text-[12px] text-ink-soft">
          <span className="tabular-nums">Page {page + 1} of {pages}</span>
          <button type="button" className="icon-button" aria-label="Newer orders" disabled={!page} onClick={() => setPage(page - 1)}><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" className="icon-button" aria-label="Older orders" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}><ChevronRight className="h-4 w-4" /></button>
        </div>
      ) : null}

      {view.imports.length ? (
        <details className="mt-5 border-t border-line pt-4">
          <summary className="cursor-pointer text-[13px] font-semibold text-ink">Imported files <span className="chip-count">{view.imports.length}</span></summary>
          <ul className="mt-3 grid gap-2">
            {view.imports.map((item) => (
              <li key={item.id} className="flex items-center gap-3 rounded-2xl bg-cream/60 px-4 py-2.5">
                <FileSpreadsheet className="h-4 w-4 shrink-0 text-sage-dark" />
                <span className="min-w-0 flex-1"><span className="block truncate text-[12.5px] font-medium text-ink">{item.name}</span><span className="text-[11.5px] text-ink-faint">{full(item.orders)} orders · {item.by || "Former member"} · {timeAgo(item.at)}</span></span>
                <button type="button" className="icon-button" disabled={busy === item.id} aria-label={`Remove the orders of ${item.name}`} title="Remove the orders of this file" onClick={() => { if (window.confirm(`Remove the ${full(item.orders)} orders that came from “${item.name}”?`)) void act(item.id, () => api(`${url}/imports/${item.id}`, { method: "DELETE" }), "The orders of this file are removed."); }}><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
