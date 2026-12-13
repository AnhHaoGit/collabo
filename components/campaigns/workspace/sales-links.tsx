"use client";

import { useState, type FormEvent } from "react";
import { toast } from "react-toastify";
import { ArrowDown, ArrowRight, CircleAlert, Copy, Link2, Trash2 } from "lucide-react";
import { Modal } from "@/components/campaigns/controls";
import { api, errorText } from "@/components/planner/shared";
import { NoData, Panel, compact, full, percent } from "@/components/campaigns/workspace/charts";
import type { FormProps } from "@/components/campaigns/workspace/sales-forms";
import { LINK_LIMITS } from "@/lib/link-types";
import type { Alert } from "@/lib/sales-alerts";
import type { SalesSummary, SalesView } from "@/lib/sales-types";

/* ------------------------------------------------------------------ */
/* Things to look at                                                   */
/* ------------------------------------------------------------------ */

export function Alerts({ items }: { items: Alert[] }) {
  if (!items.length) return null;
  return (
    <section className="card min-w-0 p-4 sm:p-6">
      <h3 className="section-title">Needs a look <span className="chip-count">{items.length}</span></h3>
      <ul className={`mt-4 grid gap-3 ${items.length > 1 ? "lg:grid-cols-2" : ""}`}>
        {items.map((item) => (
          <li key={item.id} className="flex items-start gap-3 rounded-2xl border border-line bg-cream/60 px-4 py-3">
            <CircleAlert className={`mt-0.5 h-4 w-4 shrink-0 ${item.tone === "bad" ? "text-danger" : "text-ink-soft"}`} />
            <span className="min-w-0"><span className="block break-words text-[13px] font-semibold text-ink">{item.title}</span><span className="mt-0.5 block text-[12px] leading-relaxed text-ink-soft">{item.text}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* From views to orders                                                */
/* ------------------------------------------------------------------ */

export function Funnel({ view, sum, creatorId }: { view: SalesView; sum: SalesSummary; creatorId: string }) {
  const mine = <T extends { creatorId: string }>(rows: T[]) => (creatorId ? rows.filter((row) => row.creatorId === creatorId) : rows);
  const posts = mine(view.posts).filter((post) => post.views !== null);
  const clicks = mine(view.links).reduce((total, link) => total + link.clicks, 0);
  const steps = [
    { label: "Views", value: posts.length ? posts.reduce((total, post) => total + post.views!, 0) : null, missing: "Add posts in Charts" },
    { label: "Link clicks", value: mine(view.links).length ? clicks : null, missing: "Make a tracking link" },
    { label: "Orders", value: sum.orders + sum.returned + sum.cancelled, missing: "" },
    { label: "Delivered", value: sum.orders - sum.pending, missing: "" },
  ];
  return (
    <Panel title="From views to orders" hint="Where people drop off. Someone can also buy with a code without opening a link.">
      <ol className="flex flex-col gap-1 lg:flex-row lg:items-stretch">
        {steps.map((step, index) => {
          const before = steps.slice(0, index).findLast((item) => item.value !== null);
          /* More orders than clicks means people bought without the link, so a share says nothing. */
          const rate = step.value !== null && before?.value && step.value <= before.value ? (step.value / before.value) * 100 : null;
          return (
            <li key={step.label} className={`flex min-w-0 flex-col items-center gap-1 lg:flex-row lg:items-stretch ${index ? "lg:flex-[1_1_4rem]" : "lg:flex-[1_1_0]"}`}>
              {index ? (
                <span className="flex shrink-0 items-center gap-1 px-1 text-[11.5px] tabular-nums text-ink-soft lg:w-16 lg:flex-col lg:justify-center" title={rate === null ? undefined : `${step.label} for every 100 ${before!.label.toLowerCase()}`}>
                  <ArrowDown className="h-3.5 w-3.5 lg:hidden" aria-hidden /><ArrowRight className="hidden h-3.5 w-3.5 lg:block" aria-hidden />
                  {rate === null ? "—" : rate > 0 && rate < 0.01 ? "<0.01%" : percent(rate)}
                  {/* A step without a number is skipped, so say what the share is of. */}
                  {rate !== null && before !== steps[index - 1] ? <span className="text-[11px] text-ink-faint">of {before!.label.toLowerCase()}</span> : null}
                </span>
              ) : null}
              <span className="flex w-full min-w-0 flex-col justify-center rounded-2xl border border-line bg-cream/60 px-4 py-3 text-center lg:w-auto lg:flex-1">
                <span className="block text-[12px] text-ink-soft">{step.label}</span>
                <span className="mt-0.5 block text-[1.25rem] font-semibold leading-tight tabular-nums text-ink" title={step.value === null ? undefined : full(step.value)}>{compact(step.value)}</span>
                {step.value === null ? <span className="text-[11.5px] text-ink-faint">{step.missing}</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

/* ------------------------------------------------------------------ */
/* Tracking links                                                      */
/* ------------------------------------------------------------------ */

async function copy(url: string) {
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Link copied.");
  } catch {
    toast.error("Could not copy the link.");
  }
}

export function LinkForm({ url, view, onClose, onSaved, shops }: FormProps & { shops: { name: string; url: string }[] }) {
  const [target, setTarget] = useState(shops[0]?.url ?? "");
  const [creatorId, setCreatorId] = useState(view.creators.length === 1 ? view.creators[0].id : "");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!target.trim() || !creatorId) {
      toast.error(target.trim() ? "Pick the creator who will share this link." : "Paste the link to the product.");
      return;
    }
    setBusy(true);
    try {
      const { item } = await api<{ item: { url: string } }>(`${url}/links`, { method: "POST", json: { target, creatorId, label } });
      await onSaved();
      await navigator.clipboard.writeText(item.url).then(() => toast.success("Link made and copied."), () => toast.success("Link made."));
      onClose();
    } catch (err) {
      toast.error(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={() => (busy ? undefined : onClose())}
      title="New tracking link"
      description="Make one link for each post, so you can see which post brings people to the shop."
      footer={<><button type="button" className="btn btn-secondary" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" form="sales-link" className="btn btn-primary" disabled={busy}>{busy ? "Making…" : "Make link"}</button></>}
    >
      <form id="sales-link" className="grid gap-4" onSubmit={submit}>
        <label className="grid gap-1.5"><span className="field-label">Goes to</span>
          <input className="field" inputMode="url" list="shop-links" placeholder="https://…" maxLength={LINK_LIMITS.target} value={target} onChange={(event) => setTarget(event.target.value)} />
          <datalist id="shop-links">{shops.map((shop) => <option key={shop.url} value={shop.url}>{shop.name}</option>)}</datalist>
          <span className="field-hint">The product page on TikTok Shop, Shopee, Lazada or your website.</span>
        </label>
        <label className="grid gap-1.5"><span className="field-label">Shared by</span>
          <select className="field" value={creatorId} onChange={(event) => setCreatorId(event.target.value)}>
            <option value="">Pick the creator</option>
            {view.creators.map((creator) => <option key={creator.id} value={creator.id}>{creator.username}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5"><span className="field-label">For which post <span className="field-optional">Optional</span></span>
          <input className="field" maxLength={LINK_LIMITS.label} placeholder="TikTok video 1" value={label} onChange={(event) => setLabel(event.target.value)} />
        </label>
      </form>
    </Modal>
  );
}

export function LinksPanel({ url, view, creatorId, onAdd, onChanged }: { url: string; view: SalesView; creatorId: string; onAdd: () => void; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState("");
  const links = creatorId ? view.links.filter((link) => link.creatorId === creatorId) : view.links;
  const people = new Map(view.creators.map((person) => [person.id, person.username]));

  async function remove(id: string, name: string) {
    if (!window.confirm(`Remove the link “${name}”? It stops working for everyone who has it.`)) return;
    setBusy(id);
    try {
      await api(`${url}/links/${id}`, { method: "DELETE" });
      await onChanged();
      toast.success("Link removed.");
    } catch (err) {
      toast.error(errorText(err));
    }
    setBusy("");
  }

  return (
    <Panel title="Tracking links" hint="Short links that count who opens them. Previews by apps and bots are left out." action={view.access.money ? <button type="button" className="btn btn-secondary btn-sm" onClick={onAdd}><Link2 className="h-3.5 w-3.5" /> New link</button> : undefined}>
      {links.length ? (
        <ul className="grid max-h-96 gap-2 overflow-y-auto">
          {links.map((link) => {
            const name = link.label || link.url.replace(/^https?:\/\//, "");
            return (
              <li key={link.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line bg-cream/50 px-4 py-3">
                <span className="min-w-0 flex-1 basis-52">
                  <span className="block truncate text-[13px] font-medium text-ink">{name}</span>
                  <a href={link.target} target="_blank" rel="noreferrer" className="block truncate text-[11.5px] text-ink-faint hover:underline">{people.get(link.creatorId) ?? "Former member"} · {link.channel} · {link.target.replace(/^https?:\/\/(www\.)?/, "")}</a>
                </span>
                <span className="text-[12px] tabular-nums text-ink-soft"><strong className="text-[13px] font-semibold text-ink">{full(link.clicks)}</strong> click{link.clicks === 1 ? "" : "s"} · {full(link.people)} {link.people === 1 ? "visitor" : "visitors"}</span>
                <span className="flex gap-2">
                  <button type="button" className="icon-button" aria-label={`Copy the link ${name}`} title={link.url} onClick={() => copy(link.url)}><Copy className="h-4 w-4" /></button>
                  {view.access.money ? <button type="button" className="icon-button" disabled={busy === link.id} aria-label={`Remove the link ${name}`} onClick={() => remove(link.id, name)}><Trash2 className="h-4 w-4" /></button> : null}
                </span>
              </li>
            );
          })}
        </ul>
      ) : <NoData title="No links yet" text={view.access.own ? "Links the brand makes for you show up here. Put them in your posts or bio." : "Make a link for each post to see how many people go to the shop."} />}
    </Panel>
  );
}
