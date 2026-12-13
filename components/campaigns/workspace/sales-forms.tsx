"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "react-toastify";
import { FileUp, Plus, Trash2 } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Modal, NumberInput, TagInput, Toggle } from "@/components/campaigns/controls";
import { api, errorText } from "@/components/planner/shared";
import { CostFile } from "@/components/campaigns/workspace/cost-file";
import type { CostFinding, CostKind } from "@/lib/sales-read";
import { BUDGET_LINES } from "@/lib/campaign-types";
import { NO_COSTS, ORDER_STATUSES, ORDER_STATUS_LABEL, SALES_CHANNELS, SALES_LIMITS, type SalesView, type SpendLine } from "@/lib/sales-types";
import { MoneyInput, useCampaignPlace } from "@/components/campaigns/money";

export type FormProps = { url: string; view: SalesView; onClose: () => void; onSaved: () => Promise<void> };

function Group({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <fieldset className="grid min-w-0 gap-3">
      <legend className="text-[13.5px] font-semibold text-ink">{title}</legend>
      <p className="text-[12px] leading-relaxed text-ink-soft">{hint}</p>
      {children}
    </fieldset>
  );
}

function Footer({ form, busy, label, onClose }: { form: string; busy: boolean; label: string; onClose: () => void }) {
  return (
    <>
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={onClose}>Cancel</button>
      <button type="submit" form={form} className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : label}</button>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Costs                                                               */
/* ------------------------------------------------------------------ */

type SpendDraft = Omit<SpendLine, "amount"> & { amount: number | null };

export function CostsForm({ url, view, onClose, onSaved }: FormProps) {
  const { currency, money } = useCampaignPlace();
  const saved = view.costs ?? NO_COSTS;
  const [products, setProducts] = useState(() => view.products.map((product) => ({ ...product, cost: saved.products.find((item) => item.id === product.id)?.cost ?? null })));
  const [channels, setChannels] = useState(() =>
    SALES_CHANNELS.map((channel) => {
      const fee = saved.channels.find((item) => item.channel === channel);
      return { channel, percent: fee ? String(fee.percent) : "", fixed: fee?.fixed ?? null };
    }),
  );
  const [perOrder, setPerOrder] = useState<number | null>(saved.perOrder || null);
  const [perReturn, setPerReturn] = useState<number | null>(saved.perReturn || null);
  const [spend, setSpend] = useState<SpendDraft[]>(saved.spend);
  const [share, setShare] = useState(saved.shareWithAgency);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);

  /** Writes what a file says over the form. Everything the file does not mention stays. */
  function fill(found: CostFinding[]) {
    const of = (kind: CostKind) => found.filter((row) => row.kind === kind);
    const sum = (rows: CostFinding[]) => rows.reduce((all, row) => all + row.amount, 0);
    setProducts((rows) => rows.map((row) => ({ ...row, cost: of("product").find((item) => item.productId === row.id)?.amount ?? row.cost })));
    setChannels((rows) => rows.map((row) => {
      const percent = of("shop_percent").filter((item) => item.channel === row.channel);
      const fixed = of("shop_fixed").filter((item) => item.channel === row.channel);
      return { ...row, percent: percent.length ? String(Math.round(sum(percent) * 100) / 100) : row.percent, fixed: fixed.length ? sum(fixed) : row.fixed };
    }));
    if (of("per_order").length) setPerOrder(sum(of("per_order")));
    if (of("per_return").length) setPerReturn(sum(of("per_return")));
    /* Reading the same file again updates its lines instead of adding them twice. */
    const next = [...spend];
    const used = new Set<string>();
    for (const row of of("campaign")) {
      const label = row.label.slice(0, SALES_LIMITS.label);
      const at = next.findIndex((line) => !used.has(line.id) && line.creatorId === row.creatorId && line.label.trim().toLowerCase() === label.toLowerCase());
      const line = { id: at >= 0 ? next[at].id : crypto.randomUUID(), label, amount: row.amount, creatorId: row.creatorId };
      used.add(line.id);
      if (at >= 0) next[at] = line;
      else next.push(line);
    }
    setSpend(next.slice(0, SALES_LIMITS.spend));
    if (next.length > SALES_LIMITS.spend) toast.warn(`Only ${SALES_LIMITS.spend} campaign costs fit. ${next.length - SALES_LIMITS.spend} were left out.`);
    toast.info("The form is filled in. Check it, then save.");
    setReading(false);
  }

  const budgetLines = view.budget?.lines.length ? view.budget.lines : view.budget?.total ? [{ label: "Campaign budget", amount: view.budget.total }] : [];
  const total = spend.reduce((sum, line) => sum + (line.amount ?? 0), 0);
  const editSpend = (id: string, change: Partial<SpendDraft>) => setSpend((rows) => rows.map((row) => (row.id === id ? { ...row, ...change } : row)));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const lines = spend.filter((line) => line.label.trim() || line.amount !== null);
    if (lines.some((line) => !line.label.trim() || line.amount === null)) {
      toast.error("Each campaign cost needs a name and an amount.");
      return;
    }
    if (channels.some((row) => Number(row.percent) > 100)) {
      toast.error("A shop fee can't be more than 100%.");
      return;
    }
    setBusy(true);
    try {
      await api(url, {
        method: "PUT",
        json: {
          costs: {
            products: products.filter((item) => item.cost !== null).map(({ id, cost }) => ({ id, cost })),
            channels: channels.filter((row) => row.percent !== "" || row.fixed !== null).map((row) => ({ channel: row.channel, percent: Number(row.percent) || 0, fixed: row.fixed ?? 0 })),
            perOrder: perOrder ?? 0,
            perReturn: perReturn ?? 0,
            spend: lines,
            shareWithAgency: share,
          },
        },
      });
      await onSaved();
      toast.success("Costs saved. The profit is up to date.");
      onClose();
    } catch (err) {
      toast.error(errorText(err));
      setBusy(false);
    }
  }

  if (reading) return <CostFile url={url} view={view} onClose={() => setReading(false)} onUse={fill} />;

  return (
    <Modal open onClose={() => (busy ? undefined : onClose())} size="lg" title="Costs" description="Collabo uses these to work out profit. Creators never see them." footer={<Footer form="sales-costs" busy={busy} label="Save costs" onClose={onClose} />}>
      <form id="sales-costs" className="grid gap-7" onSubmit={submit}>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-cream/50 px-4 py-3">
          <p className="min-w-0 text-[12.5px] leading-relaxed text-ink-soft">Have the costs in a file? Read them from Excel, CSV, or a doc or sheet on Collabo.</p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReading(true)}><FileUp className="h-3.5 w-3.5" /> Fill from a file</button>
        </div>
        <Group title="Cost of one unit" hint="What the brand pays to make or buy each product.">
          {products.length ? products.map((product) => (
            <label key={product.id} className="grid items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_12rem] sm:gap-4">
              <span className="min-w-0 text-[13px] text-ink">
                <span className="block truncate">{product.name}</span>
                <span className="text-[11.5px] text-ink-faint">{product.price ? `Sells for ${money(product.price)}` : "No price in the campaign info"}</span>
              </span>
              <MoneyInput value={product.cost} max={SALES_LIMITS.money} currency={currency} placeholder="Not set" ariaLabel={`Cost of one ${product.name}`} onChange={(cost) => setProducts((rows) => rows.map((row) => (row.id === product.id ? { ...row, cost } : row)))} />
            </label>
          )) : <p className="rounded-2xl bg-cream/70 px-4 py-3 text-[12.5px] text-ink-soft">Add products in Campaign info first.</p>}
        </Group>

        <Group title="Shop fees" hint="Copy the fees from your own seller page. They change often and depend on the category. Leave a shop empty if you don't use it.">
          <div className="grid gap-2.5">
            {channels.map((row, index) => (
              <div key={row.channel} className="grid grid-cols-2 items-center gap-x-3 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_8rem_12rem]">
                <span className="col-span-2 text-[13px] text-ink sm:col-span-1">{row.channel}</span>
                <div className="relative">
                  <input className="field !pr-9" inputMode="decimal" placeholder="0" value={row.percent} aria-label={`${row.channel} fee in percent of the order`} onChange={(event) => setChannels((rows) => rows.map((item, at) => (at === index ? { ...item, percent: event.target.value.replace(",", ".").replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 6) } : item)))} />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[12px] text-ink-faint">%</span>
                </div>
                <MoneyInput value={row.fixed} max={SALES_LIMITS.money} currency={currency} unit="/order" placeholder="0" ariaLabel={`${row.channel} fixed fee for each order`} onChange={(fixed) => setChannels((rows) => rows.map((item, at) => (at === index ? { ...item, fixed } : item)))} />
              </div>
            ))}
          </div>
        </Group>

        <Group title="Delivery and returns" hint="Only what the shop pays, not the customer.">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5"><span className="field-label">Packing and delivery per order</span><MoneyInput value={perOrder} max={SALES_LIMITS.money} currency={currency} placeholder="0" onChange={setPerOrder} /></label>
            <label className="grid gap-1.5"><span className="field-label">Lost on each return</span><MoneyInput value={perReturn} max={SALES_LIMITS.money} currency={currency} placeholder="0" onChange={setPerReturn} /></label>
          </div>
        </Group>

        <Group title="Campaign costs" hint="Creator fees, ads, samples and so on. Don't add commission here, it is counted from the orders. Link a cost to a creator to see what that creator earned for you.">
          {spend.length ? (
            <ul className="grid gap-3">
              {spend.map((line) => (
                <li key={line.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-2xl border border-line bg-cream/50 p-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:border-0 sm:bg-transparent sm:p-0">
                  <input className="field" list="spend-names" maxLength={SALES_LIMITS.label} placeholder="Name" value={line.label} aria-label="Cost name" onChange={(event) => editSpend(line.id, { label: event.target.value })} />
                  <button type="button" className="icon-button sm:order-last" aria-label={`Remove ${line.label || "this cost"}`} onClick={() => setSpend((rows) => rows.filter((row) => row.id !== line.id))}><Trash2 className="h-4 w-4" /></button>
                  <div className="col-span-2 sm:col-span-1"><MoneyInput value={line.amount} max={SALES_LIMITS.money} currency={currency} placeholder="Amount" ariaLabel="Cost amount" onChange={(amount) => editSpend(line.id, { amount })} /></div>
                  <select className="field col-span-2 sm:col-span-1" value={line.creatorId} aria-label="Spent on" onChange={(event) => editSpend(line.id, { creatorId: event.target.value })}>
                    <option value="">Whole campaign</option>
                    {view.creators.map((creator) => <option key={creator.id} value={creator.id}>{creator.username}</option>)}
                  </select>
                </li>
              ))}
            </ul>
          ) : null}
          <datalist id="spend-names">{BUDGET_LINES.map((name) => <option key={name} value={name} />)}</datalist>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-secondary btn-sm" disabled={spend.length >= SALES_LIMITS.spend} onClick={() => setSpend((rows) => [...rows, { id: crypto.randomUUID(), label: "", amount: null, creatorId: "" }])}><Plus className="h-3.5 w-3.5" /> Add a cost</button>
              {!spend.length && budgetLines.length ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSpend(budgetLines.map((line) => ({ ...line, id: crypto.randomUUID(), creatorId: "" })))}>Copy from the budget</button> : null}
            </div>
            <span className="text-[12.5px] text-ink-soft">Total <strong className="font-semibold text-ink">{money(total)}</strong></span>
          </div>
        </Group>

        {view.access.share ? <Toggle checked={share} onChange={setShare} label="Let the agency see costs and profit" hint="The agency can then also change costs, codes and orders. When this is off, it only sees orders and revenue." /> : null}
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Creator codes                                                       */
/* ------------------------------------------------------------------ */

export function CodesForm({ url, view, onClose, onSaved }: FormProps) {
  const [rows, setRows] = useState(() =>
    view.creators.map((creator) => {
      const partner = view.partners.find((item) => item.creatorId === creator.id);
      return { creator, codes: partner?.codes ?? [], commission: partner?.commission === null || !partner ? "" : String(partner.commission) };
    }),
  );
  const [busy, setBusy] = useState(false);
  const edit = (id: string, change: Partial<{ codes: string[]; commission: string }>) => setRows((list) => list.map((row) => (row.creator.id === id ? { ...row, ...change } : row)));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api(url, { method: "PUT", json: { partners: rows.map((row) => ({ creatorId: row.creator.id, codes: row.codes, commission: row.commission === "" ? null : Number(row.commission) })) } });
      await onSaved();
      toast.success("Creator codes saved.");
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
      size="lg"
      title="Creator codes"
      description="Give each creator their own discount code in your shop, then write it here. Collabo uses it to tell whose order it is. Creators see their own code."
      footer={rows.length ? <Footer form="sales-codes" busy={busy} label="Save codes" onClose={onClose} /> : <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>}
    >
      {rows.length ? (
        <form id="sales-codes" className="grid gap-4" onSubmit={submit}>
          {rows.map((row) => (
            <div key={row.creator.id} className="rounded-2xl border border-line bg-cream/50 p-4">
              <p className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-ink"><Avatar src={row.creator.avatarUrl} name={row.creator.username} size="sm" className="!h-7 !w-7 !text-[10px]" /><span className="truncate">{row.creator.username}</span></p>
              <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]">
                <div className="grid content-start gap-1.5">
                  <span className="field-label">Codes</span>
                  <TagInput value={row.codes} max={SALES_LIMITS.codes} placeholder="Type a code, then Enter" ariaLabel={`Codes of ${row.creator.username}`} onChange={(codes) => edit(row.creator.id, { codes })} />
                </div>
                <label className="grid content-start gap-1.5">
                  <span className="field-label">Commission</span>
                  <div className="relative">
                    <input className="field !pr-9" inputMode="decimal" placeholder={String(view.commission)} value={row.commission} onChange={(event) => edit(row.creator.id, { commission: event.target.value.replace(",", ".").replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 6) })} />
                    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[12px] text-ink-faint">%</span>
                  </div>
                </label>
              </div>
            </div>
          ))}
          <p className="text-[12px] leading-relaxed text-ink-faint">You can also add a TikTok username or a link tag, if that is what your shop&apos;s order file shows. An empty commission uses {view.commission}%{view.commission ? ", the rate in the campaign budget" : ""}.</p>
        </form>
      ) : <p className="rounded-2xl bg-cream/70 px-4 py-6 text-center text-[13px] text-ink-soft">No creator or agency has joined this campaign yet.</p>}
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Orders by hand                                                      */
/* ------------------------------------------------------------------ */

export function OrderForm({ url, view, onClose, onSaved }: FormProps) {
  const { currency, round, today } = useCampaignPlace();
  const only = view.products.length === 1 ? view.products[0] : null;
  const [form, setForm] = useState({ day: today(), channel: SALES_CHANNELS[0] as string, productId: only?.id ?? "", creatorId: "", status: "completed", orderNo: "" });
  const [orders, setOrders] = useState<number | null>(1);
  const [units, setUnits] = useState<number | null>(1);
  const [typed, setTyped] = useState<number | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const price = view.products.find((product) => product.id === form.productId)?.price ?? null;
  /* Follows the price until someone types another amount. */
  const revenue = typed === undefined ? (price && units ? round(price * units) : null) : typed;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const problem = !form.productId ? "Pick a product." : !orders ? "Enter how many orders there were." : !units ? "Enter how many units were sold." : orders > units ? "There can't be more orders than units sold." : revenue === null ? "Enter what customers paid." : "";
    if (problem) {
      toast.error(problem);
      return;
    }
    setBusy(true);
    try {
      await api(`${url}/orders`, { method: "POST", json: { ...form, orders, units, revenue } });
      await onSaved();
      toast.success(orders === 1 ? "Order added." : `${orders} orders added.`);
      onClose();
    } catch (err) {
      toast.error(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={() => (busy ? undefined : onClose())} size="lg" title="Add orders by hand" description="Add one order, or the total of one day." footer={<Footer form="sales-order" busy={busy} label="Add" onClose={onClose} />}>
      <form id="sales-order" className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
        <label className="grid gap-1.5 sm:col-span-2"><span className="field-label">Product</span>
          <select className="field" value={form.productId} onChange={set("productId")}>
            <option value="">Pick a product</option>
            {view.products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5"><span className="field-label">Creator</span>
          <select className="field" value={form.creatorId} onChange={set("creatorId")}>
            <option value="">No creator</option>
            {view.creators.map((creator) => <option key={creator.id} value={creator.id}>{creator.username}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5"><span className="field-label">Sold on</span>
          <select className="field" value={form.channel} onChange={set("channel")}>{SALES_CHANNELS.map((channel) => <option key={channel}>{channel}</option>)}</select>
        </label>
        <label className="grid gap-1.5"><span className="field-label">Orders</span><NumberInput value={orders} max={SALES_LIMITS.units} onChange={setOrders} /></label>
        <label className="grid gap-1.5"><span className="field-label">Units sold</span><NumberInput value={units} max={SALES_LIMITS.units} onChange={setUnits} /></label>
        <label className="grid gap-1.5 sm:col-span-2"><span className="field-label">Customers paid in total</span>
          <MoneyInput value={revenue} max={SALES_LIMITS.money} currency={currency} onChange={setTyped} />
          <span className="field-hint">After discounts, without the delivery fee.</span>
        </label>
        <label className="grid gap-1.5"><span className="field-label">Day</span><input type="date" className="field" max={today()} value={form.day} onChange={set("day")} /></label>
        <label className="grid gap-1.5"><span className="field-label">Status</span>
          <select className="field" value={form.status} onChange={set("status")}>{ORDER_STATUSES.map((status) => <option key={status} value={status}>{ORDER_STATUS_LABEL[status]}</option>)}</select>
        </label>
        {orders === 1 ? <label className="grid gap-1.5 sm:col-span-2"><span className="field-label">Order number <span className="field-optional">Optional</span></span><input className="field" maxLength={60} value={form.orderNo} onChange={set("orderNo")} /><span className="field-hint">Keeps the same order from being counted twice when you import a file later.</span></label> : null}
      </form>
    </Modal>
  );
}
