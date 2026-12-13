"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "react-toastify";
import { Plus, Trash2 } from "lucide-react";
import { Modal, NumberInput } from "@/components/campaigns/controls";
import { PlatformIcon } from "@/components/platform-icon";
import { ProLock } from "@/components/billing/shared";
import { api, errorText } from "@/components/planner/shared";
import { ListSkeleton, SectionHead, type TabProps } from "@/components/campaigns/workspace/shared";
import { NoData, Panel, TimeChart, compact, full, longDay } from "@/components/campaigns/workspace/charts";
import { formatDate } from "@/lib/campaign-types";
import { PHASE_LABEL, SIGNAL_HINT, SIGNAL_KINDS, SIGNAL_LABEL, phaseAverages, type Awareness, type Phase, type SignalKind } from "@/lib/awareness-types";
import { useCampaignPlace } from "@/components/campaigns/money";

const PHASES: Phase[] = ["before", "during", "after"];

function Change({ from, to }: { from: number | null; to: number | null }) {
  if (from === null || to === null || !from) return null;
  const change = ((to - from) / from) * 100;
  return <span className={`text-[11.5px] font-semibold ${change < 0 ? "text-danger" : "text-success"}`}>{change >= 0 ? "+" : "−"}{Math.abs(change).toFixed(change && Math.abs(change) < 10 ? 1 : 0)}%</span>;
}

function SignalForm({ url, kind, onClose, onSaved }: { url: string; kind: SignalKind; onClose: () => void; onSaved: () => Promise<void> }) {
  const { today } = useCampaignPlace();
  const [form, setForm] = useState({ kind, day: today() });
  const [value, setValue] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (value === null) {
      toast.error("Enter the number.");
      return;
    }
    setBusy(true);
    try {
      await api(url, { method: "POST", json: { ...form, value } });
      await onSaved();
      toast.success("Number saved.");
      onClose();
    } catch (err) {
      toast.error(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={() => (busy ? undefined : onClose())} title="Add a number" description="Write one down each week: a few weeks before the campaign, during it and after it."
      footer={<><button type="button" className="btn btn-secondary" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" form="signal" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button></>}>
      <form id="signal" className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
        <label className="grid gap-1.5 sm:col-span-2"><span className="field-label">What</span>
          <select className="field" value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value as SignalKind })}>{SIGNAL_KINDS.map((item) => <option key={item} value={item}>{SIGNAL_LABEL[item]}</option>)}</select>
          <span className="field-hint">{SIGNAL_HINT[form.kind]}</span>
        </label>
        <label className="grid gap-1.5"><span className="field-label">Day</span><input type="date" className="field" max={today()} value={form.day} onChange={(event) => setForm({ ...form, day: event.target.value })} /></label>
        <label className="grid gap-1.5"><span className="field-label">Number</span><NumberInput value={value} max={1e10} onChange={setValue} /></label>
      </form>
    </Modal>
  );
}

function SignalPanel({ kind, data, onAdd, onRemove }: { kind: SignalKind; data: Awareness; onAdd: () => void; onRemove: (id: string) => void }) {
  const points = data.signals.filter((item) => item.kind === kind);
  const averages = phaseAverages(points, data.startDate, data.endDate);
  return (
    <Panel title={SIGNAL_LABEL[kind]} hint={SIGNAL_HINT[kind]} action={<button type="button" className="btn btn-secondary btn-sm" onClick={onAdd}><Plus className="h-3.5 w-3.5" /> Add a number</button>}>
      {points.length ? (
        <>
          {data.startDate ? (
            <dl className="mb-4 grid grid-cols-3 gap-2 text-center">
              {PHASES.map((phase) => (
                <div key={phase} className="rounded-2xl border border-line bg-cream/60 px-2 py-2.5">
                  <dt className="text-[11.5px] text-ink-soft">{PHASE_LABEL[phase]}</dt>
                  <dd className="text-[1.1rem] font-semibold tabular-nums text-ink">{averages[phase] === null ? "—" : compact(averages[phase])}</dd>
                  {phase !== "before" ? <Change from={averages.before} to={averages[phase]} /> : <span className="text-[11.5px] text-ink-faint">average</span>}
                </div>
              ))}
            </dl>
          ) : null}
          {points.length > 1 ? <TimeChart points={points} kind="line" noun={SIGNAL_LABEL[kind]} /> : null}
          <details className="mt-4">
            <summary className="cursor-pointer text-[12.5px] font-medium text-ink-soft">All numbers ({points.length})</summary>
            <ul className="mt-2 max-h-52 overflow-y-auto">
              {[...points].reverse().map((point) => (
                <li key={point.id} className="flex items-center justify-between gap-3 py-1 text-[12.5px]"><span className="text-ink-soft">{longDay(point.day)}</span><span className="ml-auto font-semibold tabular-nums text-ink">{full(point.value)}</span><button type="button" className="icon-button !h-8 !w-8" aria-label={`Remove the number of ${longDay(point.day)}`} onClick={() => onRemove(point.id)}><Trash2 className="h-3.5 w-3.5" /></button></li>
              ))}
            </ul>
          </details>
        </>
      ) : <NoData title="Nothing written down yet" text="Start before the campaign does, so there is something to compare with." />}
    </Panel>
  );
}

/** Does the campaign make the brand better known? */
export function AwarenessTab(props: TabProps) {
  if (props.data.campaign.pro) return <AwarenessBody {...props} />;
  return (
    <section className="space-y-5">
      <SectionHead title="Awareness" hint="Is the brand better known than before the campaign?" />
      <ProLock title="Awareness" text="Follow the brand's followers, searches and mentions before, during and after the campaign." />
    </section>
  );
}

function AwarenessBody({ campaignId, go }: TabProps) {
  const { money, today } = useCampaignPlace();
  const url = `/api/campaigns/${campaignId}/awareness`;
  const [data, setData] = useState<Awareness | null>(null);
  const [failed, setFailed] = useState("");
  const [adding, setAdding] = useState<SignalKind | null>(null);
  const [account, setAccount] = useState("");

  const load = useCallback(async () => {
    try {
      setData((await api<{ item: Awareness }>(url)).item);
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

  /* Brand accounts that were just added are being read now. */
  const pending = data?.accounts.some((item) => item.status === "pending") ?? false;
  useEffect(() => {
    if (!pending) return;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (tries > 15) clearInterval(timer);
      else void load();
    }, 4000);
    return () => clearInterval(timer);
  }, [pending, load]);

  async function remove(id: string) {
    if (!window.confirm("Remove this number?")) return;
    try {
      await api(`${url}/${id}`, { method: "DELETE" });
      await load();
      toast.success("Number removed.");
    } catch (err) {
      toast.error(errorText(err));
    }
  }

  const header = <SectionHead title="Awareness" hint="Is the brand better known than before the campaign?" />;
  if (!data) {
    return <section className="space-y-5">{header}{failed ? <div role="alert" className="alert alert-error flex flex-wrap items-center justify-between gap-3"><span>{failed}</span><button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>Try again</button></div> : <ListSkeleton />}</section>;
  }

  const { spend, views, reactions } = data;
  const picked = data.accounts.find((item) => item.key === account) ?? data.accounts[0];
  const points = picked ? data.history.filter((item) => item.key === picked.key).map((item) => ({ day: item.day, value: item.followers })) : [];
  const followers = data.accounts.reduce((sum, item) => sum + (item.followers ?? 0), 0);
  const gained = data.accounts.reduce((sum, item) => {
    const rows = data.history.filter((point) => point.key === item.key && (!data.startDate || point.day >= data.startDate || today() < data.startDate));
    return rows.length > 1 ? sum + rows[rows.length - 1].followers - rows[0].followers : sum;
  }, 0);
  const tiles = [
    { label: "Views", value: compact(views || null), note: data.posts ? `${data.posts} post${data.posts === 1 ? "" : "s"} in Charts` : "No posts yet" },
    { label: "Reactions", value: compact(reactions || null), note: "Likes, comments, shares, saves" },
    ...(spend ? [
      { label: "Cost per 1,000 views", value: spend.amount && views ? money((spend.amount / views) * 1000) : "—", note: spend.planned ? "From the planned budget" : "All campaign costs" },
      { label: "Cost per reaction", value: spend.amount && reactions ? money(spend.amount / reactions) : "—", note: spend.planned ? "From the planned budget" : "All campaign costs" },
    ] : []),
    { label: "Brand followers", value: compact(followers || null), note: gained ? `${gained > 0 ? "+" : "−"}${full(Math.abs(gained))} since we started counting` : "Read once a day" },
  ];

  return (
    <section className="charts space-y-5">
      {header}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {tiles.map((tile) => (
          <div key={tile.label} className="stat-tile card min-w-0 p-4"><span className="block text-[12px] text-ink-soft">{tile.label}</span><span className="mt-1 block truncate text-[1.4rem] font-semibold leading-tight tracking-[-0.02em] text-ink">{tile.value}</span><span className="mt-1 block text-[11.5px] leading-snug text-ink-faint">{tile.note}</span></div>
        ))}
      </div>
      {!data.posts ? <p className="text-[12.5px] text-ink-soft">Views come from the posts in <button type="button" className="font-semibold text-sage-dark hover:underline" onClick={() => go("charts")}>Charts</button>.</p> : null}

      <Panel
        title="Brand followers"
        hint="From the social accounts on the brand's profile. Collabo reads them once a day."
        action={data.accounts.length > 1 ? <select className="field !w-auto !py-1.5 !text-[12px]" value={picked?.key} aria-label="Account" onChange={(event) => setAccount(event.target.value)}>{data.accounts.map((item) => <option key={item.key} value={item.key}>{item.platform}</option>)}</select> : undefined}
      >
        {picked ? (
          <>
            <p className="mb-4 flex items-center gap-3 text-[12.5px] text-ink-soft"><PlatformIcon platform={picked.platform} className="h-9 w-9" /><span className="min-w-0"><a href={picked.url} target="_blank" rel="noreferrer" className="block truncate font-medium text-ink hover:underline">{picked.url.replace(/^https?:\/\/(www\.)?/, "")}</a>{picked.status === "pending" ? "Reading the followers…" : picked.status === "ok" ? `${picked.followers === null ? "The platform does not show followers" : `${full(picked.followers)} followers`}` : "We could not read this account. We will try again automatically."}</span></p>
            {points.length > 1 ? <TimeChart points={points} kind="line" noun="Followers" /> : <NoData title={points.length ? `${full(points[0].value)} followers on ${longDay(points[0].day)}` : "No reading yet"} text="The chart appears after the second day." />}
          </>
        ) : <NoData title="No social accounts" text="Add TikTok, Facebook, Instagram, YouTube or Threads links to the brand's profile to follow their growth." />}
      </Panel>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
        {SIGNAL_KINDS.map((kind) => <SignalPanel key={kind} kind={kind} data={data} onAdd={() => setAdding(kind)} onRemove={remove} />)}
      </div>
      <p className="text-[11.5px] leading-relaxed text-ink-faint">{data.startDate ? `The campaign runs from ${formatDate(data.startDate)}${data.endDate ? ` to ${formatDate(data.endDate)}` : ""}. ` : ""}A rise during the campaign can also come from other ads, sales or the season, so read these numbers together.</p>
      {adding ? <SignalForm url={url} kind={adding} onClose={() => setAdding(null)} onSaved={load} /> : null}
    </section>
  );
}
