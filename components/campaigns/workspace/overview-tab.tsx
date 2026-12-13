"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AlertCircle, ArrowRight, CalendarDays, CheckCircle2, CheckSquare, Clapperboard, FileSignature, FolderOpen, Images, StickyNote, Wallet } from "lucide-react";
import { api, errorText } from "@/components/planner/shared";
import { eventSwatch, formatWhen } from "@/lib/planner-types";
import type { WorkspaceOverview } from "@/lib/workspace-types";
import { ListSkeleton, PersonLine, SectionHead, type TabProps } from "@/components/campaigns/workspace/shared";
import { LogList } from "@/components/campaigns/workspace/activity-tab";
import { useCampaignPlace } from "@/components/campaigns/money";

function Tile({ icon, value, label, sub, tone = "info", onClick }: { icon: ReactNode; value: string | number; label: string; sub?: string; tone?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="card group flex flex-col items-start p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-lift">
      <span className="tone-pill !p-1.5" data-tone={tone}>{icon}</span>
      <span className="mt-3 text-[1.55rem] font-semibold leading-none text-ink">{value}</span>
      <span className="mt-1 text-[12px] text-ink-soft">{label}</span>
      {sub ? <span className="mt-0.5 text-[11.5px] text-ink-faint">{sub}</span> : null}
    </button>
  );
}

export function OverviewTab({ campaignId, go }: TabProps) {
  const { money } = useCampaignPlace();
  const [data, setData] = useState<WorkspaceOverview | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function run() {
      try {
        setData(await api<WorkspaceOverview>(`/api/campaigns/${campaignId}/workspace`));
      } catch (err) {
        setError(errorText(err));
      }
    }
    void run();
  }, [campaignId]);

  if (error) return <p className="alert alert-error">{error}</p>;
  if (!data) return <ListSkeleton rows={4} />;
  const c = data.counts;

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-5">
        <section className="card p-5 sm:p-6">
          <SectionHead title="Needs you" hint="What is waiting on you in this campaign, across every tab." />
          {data.attention.length ? (
            <ul className="mt-4 grid gap-2">
              {data.attention.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => go(item.tab)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3 text-left transition-colors hover:border-moss">
                    <span className="tone-pill !p-1.5" data-tone={item.tone}><AlertCircle className="h-3.5 w-3.5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold text-ink">{item.title}</span>
                      <span className="block truncate text-[12px] text-ink-faint">{item.detail}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-ink-faint" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 flex items-center gap-2 rounded-2xl bg-mist/60 px-4 py-4 text-[13px] text-sage-dark">
              <CheckCircle2 className="h-4 w-4" /> You are all caught up.
            </p>
          )}
        </section>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile icon={<Clapperboard className="h-4 w-4" />} value={c.deliverables} label="Creator content" sub={`${c.awaitingReview} to review · ${c.live} live`} onClick={() => go("deliverables")} />
          <Tile icon={<CheckSquare className="h-4 w-4" />} value={c.openTodos} label="Open to-dos" sub={c.overdueTodos ? `${c.overdueTodos} overdue` : "None overdue"} tone={c.overdueTodos ? "danger" : "ok"} onClick={() => go("todos")} />
          <Tile icon={<Wallet className="h-4 w-4" />} value={c.paymentsConfirmed} label="Payments confirmed" sub={`${money(c.paidTotal)} · ${c.paymentsPending} waiting`} tone={c.paymentsPending ? "warn" : "ok"} onClick={() => go("media")} />
          <Tile icon={<FileSignature className="h-4 w-4" />} value={c.contractsSigned} label="Signed contracts" sub={`${c.contractsWaiting} waiting for signatures`} tone="ok" onClick={() => go("contracts")} />
          <Tile icon={<CalendarDays className="h-4 w-4" />} value={c.upcomingEvents} label="Upcoming events" onClick={() => go("calendar")} />
          <Tile icon={<StickyNote className="h-4 w-4" />} value={c.notes} label="Shared notes" tone="muted" onClick={() => go("notes")} />
          <Tile icon={<FolderOpen className="h-4 w-4" />} value={c.files} label="Files" tone="muted" onClick={() => go("files")} />
          <Tile icon={<Images className="h-4 w-4" />} value={c.media} label="Photos, videos & proofs" tone="muted" onClick={() => go("media")} />
        </div>

        <section className="card p-5 sm:p-6">
          <SectionHead title="Next 14 days">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => go("calendar")}>Open calendar</button>
          </SectionHead>
          {data.upcoming.length ? (
            <ul className="mt-4 grid gap-2">
              {data.upcoming.map((event) => (
                <li key={event.id} className="flex items-center gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3">
                  <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: eventSwatch(event.color) }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold text-ink">{event.title}</span>
                    <span className="block truncate text-[12px] text-ink-faint">{formatWhen(event.start, event.allDay)}{event.location ? ` · ${event.location}` : ""}</span>
                  </span>
                  <PersonLine person={event.author} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 rounded-2xl bg-cream/60 px-4 py-5 text-center text-[13px] text-ink-soft">Nothing scheduled. Add shoots, deadlines and calls to the shared calendar.</p>
          )}
        </section>
      </div>

      <aside className="min-w-0">
        <section className="card p-5">
          <SectionHead title="Latest activity">
            <button type="button" className="text-[12.5px] font-semibold text-sage-dark hover:underline" onClick={() => go("activity")}>See all</button>
          </SectionHead>
          <div className="mt-3">
            <LogList items={data.log} go={go} compact />
          </div>
        </section>
      </aside>
    </div>
  );
}
