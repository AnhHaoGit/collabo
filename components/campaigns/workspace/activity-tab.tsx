"use client";

import { useCallback, useEffect, useState } from "react";
import { History, ShieldCheck } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { api, errorText } from "@/components/planner/shared";
import { timeAgo } from "@/components/files/shared";
import { LOG_AREA_LABEL, type LogArea, type LogEntry } from "@/lib/workspace-types";
import { EmptyBox, ListSkeleton, SectionHead, when, type TabProps } from "@/components/campaigns/workspace/shared";

export function LogList({ items, go, compact = false }: { items: LogEntry[]; go: (tab: string) => void; compact?: boolean }) {
  if (!items.length) return <p className="rounded-2xl bg-cream/60 px-4 py-5 text-center text-[13px] text-ink-soft">Nothing has happened here yet.</p>;
  return (
    <ol className="relative grid gap-0.5">
      {items.map((item) => (
        <li key={item.id} className="flex gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-white/70">
          <Avatar src={item.actor?.avatarUrl} name={item.actor?.username ?? "?"} size="sm" className="!h-8 !w-8 !text-[10px] shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] leading-snug text-ink">
              <span className="font-semibold">{item.actor?.username ?? "A former member"}</span> {item.text}
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-ink-faint">
              <span title={when(item.at)}>{compact ? timeAgo(item.at) : when(item.at)}</span>
              <span>·</span>
              {item.tab ? (
                <button type="button" className="font-medium text-sage-dark hover:underline" onClick={() => go(item.tab!)}>
                  {LOG_AREA_LABEL[item.area]}
                </button>
              ) : (
                <span>{LOG_AREA_LABEL[item.area]}</span>
              )}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

const AREAS: ("all" | LogArea)[] = ["all", "deliverable", "sale", "payment", "media", "file", "todo", "event", "note", "member"];

/** Everything anyone did on the dashboard. Entries can't be edited or deleted. */
export function ActivityTab({ campaignId, go }: TabProps) {
  const [area, setArea] = useState<"all" | LogArea>("all");
  const [items, setItems] = useState<LogEntry[] | null>(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (before = "") => {
      const data = await api<{ items: LogEntry[] }>(`/api/campaigns/${campaignId}/workspace/log?area=${area}${before ? `&before=${encodeURIComponent(before)}` : ""}`);
      setMore(data.items.length >= 60);
      return data.items;
    },
    [campaignId, area],
  );

  useEffect(() => {
    async function run() {
      setItems(null);
      try {
        setItems(await load());
      } catch (err) {
        setItems([]);
        console.error(errorText(err));
      }
    }
    void run();
  }, [load]);

  async function older() {
    if (!items?.length) return;
    setBusy(true);
    try {
      const next = await load(items[items.length - 1].at);
      setItems([...items, ...next]);
    } catch {
      setMore(false);
    }
    setBusy(false);
  }

  return (
    <section className="card p-5 sm:p-6">
      <SectionHead
        title="Activity log"
        hint={
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-sage-dark" /> Every change on this dashboard is recorded with who did it and when. Nobody can edit or delete entries.
          </span>
        }
      />
      <div className="mt-4 flex flex-wrap gap-1.5">
        {AREAS.map((item) => (
          <button key={item} type="button" className="chip" data-active={area === item} aria-pressed={area === item} onClick={() => setArea(item)}>
            {item === "all" ? "Everything" : LOG_AREA_LABEL[item]}
          </button>
        ))}
      </div>
      <div className="mt-4">
        {items === null ? (
          <ListSkeleton rows={5} />
        ) : items.length ? (
          <>
            <LogList items={items} go={go} />
            {more ? (
              <div className="mt-3 text-center">
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={older}>{busy ? "Loading…" : "Show older"}</button>
              </div>
            ) : null}
          </>
        ) : (
          <EmptyBox icon={<History className="h-5 w-5" />} title="Nothing here yet" text="Uploads, reviews, payments and to-dos show up here as people work." />
        )}
      </div>
    </section>
  );
}
