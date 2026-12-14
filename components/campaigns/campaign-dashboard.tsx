"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  Clapperboard,
  FileSignature,
  FolderOpen,
  Gauge,
  Images,
  Info,
  LayoutDashboard,
  Megaphone,
  Lock,
  ReceiptText,
  ShoppingBag,
  StickyNote,
  Users,
} from "lucide-react";
import { Avatar } from "@/components/avatar";
import { useUnlock } from "@/components/billing/shared";
import { BrandLogo, StatusBadge } from "@/components/campaigns/controls";
import { CampaignDetail } from "@/components/campaigns/campaign-detail";
import { CampaignMembers } from "@/components/campaigns/campaign-members";
import { api, errorText } from "@/components/planner/shared";
import { PageShell } from "@/components/ui";
import type { DashboardData } from "@/components/campaigns/workspace/shared";
import { OverviewTab } from "@/components/campaigns/workspace/overview-tab";
import { NotesTab } from "@/components/campaigns/workspace/notes-tab";
import { TodosTab } from "@/components/campaigns/workspace/todos-tab";
import { CalendarTab } from "@/components/campaigns/workspace/calendar-tab";
import { FilesTab } from "@/components/campaigns/workspace/files-tab";
import { MediaTab } from "@/components/campaigns/workspace/media-tab";
import { DeliverablesTab } from "@/components/campaigns/workspace/deliverables-tab";
import { ContractsTab } from "@/components/campaigns/workspace/contracts-tab";
import { ChartsTab } from "@/components/campaigns/workspace/charts-tab";
import { FeesTab } from "@/components/campaigns/workspace/fees-tab";
import { PerformanceTab } from "@/components/campaigns/workspace/performance-tab";
import { SalesTab } from "@/components/campaigns/workspace/sales-tab";
import { AwarenessTab } from "@/components/campaigns/workspace/awareness-tab";
import { ActivityTab } from "@/components/campaigns/workspace/activity-tab";
import { formatDate } from "@/lib/campaign-types";
import { WORKSPACE_TABS, type WorkspaceTab } from "@/lib/workspace-types";
import { CampaignPlace } from "@/components/campaigns/money";

const TAB_META: Record<WorkspaceTab, { label: string; icon: ReactNode }> = {
  overview: { label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
  info: { label: "Campaign info", icon: <Info className="h-4 w-4" /> },
  members: { label: "Team & access", icon: <Users className="h-4 w-4" /> },
  deliverables: { label: "Creator content", icon: <Clapperboard className="h-4 w-4" /> },
  todos: { label: "To-dos", icon: <CheckSquare className="h-4 w-4" /> },
  calendar: { label: "Calendar", icon: <CalendarDays className="h-4 w-4" /> },
  notes: { label: "Notes", icon: <StickyNote className="h-4 w-4" /> },
  files: { label: "Files", icon: <FolderOpen className="h-4 w-4" /> },
  media: { label: "Media & payments", icon: <Images className="h-4 w-4" /> },
  fees: { label: "Collabo fees", icon: <ReceiptText className="h-4 w-4" /> },
  contracts: { label: "Contracts", icon: <FileSignature className="h-4 w-4" /> },
  charts: { label: "Charts", icon: <BarChart3 className="h-4 w-4" /> },
  performance: { label: "CTR, CPA & ROAS", icon: <Gauge className="h-4 w-4" /> },
  sales: { label: "Sales", icon: <ShoppingBag className="h-4 w-4" /> },
  awareness: { label: "Awareness", icon: <Megaphone className="h-4 w-4" /> },
  activity: { label: "Activity log", icon: <Activity className="h-4 w-4" /> },
};

function tabFromUrl(): WorkspaceTab {
  if (typeof window === "undefined") return "overview";
  const value = new URLSearchParams(window.location.search).get("tab");
  return (WORKSPACE_TABS as readonly string[]).includes(value ?? "") ? (value as WorkspaceTab) : "overview";
}

/** Campaign dashboard: everything one campaign works on. Only its members can open it. */
export function CampaignDashboard({ campaignId }: { campaignId: string }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<WorkspaceTab>("overview");

  const load = useCallback(async () => {
    try {
      setData(await api<DashboardData>(`/api/campaigns/${campaignId}/dashboard`));
    } catch (err) {
      setError(errorText(err, "Could not open the dashboard."));
    }
  }, [campaignId]);

  useEffect(() => {
    async function run() {
      setTab(tabFromUrl());
      await load();
    }
    void run();
    const onPop = () => setTab(tabFromUrl());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [load]);

  useUnlock(data !== null && !data.campaign.pro, load);

  useEffect(() => {
    /* Keep the open tab in sight. Only the tab bar moves, never the page. */
    let width = 0;
    const show = () => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      const selected = document.querySelector<HTMLElement>('.workspace-tabs [aria-selected="true"]');
      const bar = selected?.parentElement;
      if (!selected || !bar) return;
      const box = selected.getBoundingClientRect();
      const frame = bar.getBoundingClientRect();
      bar.scrollLeft += box.left + box.width / 2 - (frame.left + frame.width / 2);
    };
    show();
    window.addEventListener("resize", show);
    return () => window.removeEventListener("resize", show);
  }, [tab, data]);

  const go = useCallback((next: string) => {
    if (!(WORKSPACE_TABS as readonly string[]).includes(next)) return;
    setTab(next as WorkspaceTab);
    const url = new URL(window.location.href);
    if (next === "overview") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.pushState(null, "", url);
    const nav = document.querySelector<HTMLElement>(".workspace-tabs");
    if (nav && nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ block: "start" });
  }, []);

  if (error) {
    return (
      <PageShell>
        <Link href={`/app/campaigns/${campaignId}`} className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft hover:text-sage-dark">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to campaign
        </Link>
        <div className="mx-auto mt-8 max-w-md rounded-panel border border-line bg-white/70 px-6 py-12 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-mist text-sage-dark"><Lock className="h-5 w-5" /></span>
          <p className="mt-4 text-[14px] font-semibold text-ink">{error}</p>
        </div>
      </PageShell>
    );
  }

  if (!data) {
    return (
      <PageShell>
        <div className="h-28 animate-pulse rounded-panel bg-white/50" />
        <div className="mt-4 h-12 animate-pulse rounded-full bg-white/50" />
        <div className="mt-5 grid gap-4 sm:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-24 animate-pulse rounded-card bg-white/50" />)}</div>
      </PageShell>
    );
  }

  const { campaign } = data;
  const tabs = WORKSPACE_TABS.filter((item) => (item !== "members" || data.me.lead) && (item !== "awareness" || data.me.origin !== "kol") && (item !== "fees" || data.me.origin === "brand"));
  const active = tabs.includes(tab) ? tab : "overview";
  const props = { campaignId, data, refresh: load, go };

  return (
    <PageShell>
      <Link href="/app/campaigns" className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark">
        <ArrowLeft className="h-3.5 w-3.5" /> All campaigns
      </Link>

      <header className="mt-4 flex flex-wrap items-start gap-4">
        <BrandLogo brand={campaign.brand} size="md" />
        <div className="min-w-0 flex-1 basis-[14rem]">
          <p className="eyebrow flex items-center gap-1.5"><LayoutDashboard className="h-3.5 w-3.5" /> Campaign dashboard</p>
          <h1 className="mt-1 break-words text-[1.5rem] font-light leading-tight tracking-[-0.03em] text-ink sm:text-[1.9rem]">{campaign.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px] text-ink-soft">
            <span>{campaign.brand.name}</span>
            {campaign.agency ? <span>· with {campaign.agency.name}</span> : null}
            {campaign.startDate ? (
              <span className="inline-flex items-center gap-1"><CalendarRange className="h-3.5 w-3.5" /> {formatDate(campaign.startDate)} – {formatDate(campaign.endDate)}</span>
            ) : null}
            <StatusBadge status={campaign.status} />
          </div>
        </div>
        <button
          type="button"
          className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-white/70 py-1 pl-1 pr-3 transition-colors hover:border-moss"
          onClick={() => go(data.me.lead ? "members" : "overview")}
          title="People in this campaign"
        >
          <span className="flex -space-x-2">
            {data.members.slice(0, 5).map((member) => (
              <Avatar key={member.person.id} src={member.person.avatarUrl} name={member.person.username} size="sm" className="!h-7 !w-7 !text-[10px] ring-2 ring-white" />
            ))}
          </span>
          <span className="text-[12px] font-medium text-ink-soft">{data.members.length} people</span>
        </button>
      </header>

      <nav className="workspace-tabs" aria-label="Dashboard sections">
        <div role="tablist" className="flex gap-1 overflow-x-auto">
          {tabs.map((item) => (
            <button key={item} type="button" role="tab" aria-selected={item === active} className="workspace-tab" onClick={() => go(item)}>
              {TAB_META[item].icon}
              <span>{TAB_META[item].label}</span>
              {item === "contracts" && data.stats.mine ? <span className="workspace-dot" aria-label={`${data.stats.mine} to sign`} /> : null}
              {item === "fees" && data.stats.owed ? <span className="workspace-dot" aria-label={`${data.stats.owed} to pay`} /> : null}
            </button>
          ))}
        </div>
      </nav>

      <CampaignPlace currency={campaign.currency} zone={campaign.timezone}>
        <div className="mt-5 min-w-0" role="tabpanel">
          {active === "overview" ? <OverviewTab {...props} /> : null}
          {active === "info" ? <CampaignDetail campaignId={campaignId} embedded /> : null}
          {active === "members" ? <CampaignMembers campaignId={campaignId} embedded onChanged={load} /> : null}
          {active === "deliverables" ? <DeliverablesTab {...props} /> : null}
          {active === "todos" ? <TodosTab {...props} /> : null}
          {active === "calendar" ? <CalendarTab {...props} /> : null}
          {active === "notes" ? <NotesTab {...props} /> : null}
          {active === "files" ? <FilesTab {...props} /> : null}
          {active === "media" ? <MediaTab {...props} /> : null}
          {active === "fees" ? <FeesTab {...props} /> : null}
          {active === "contracts" ? <ContractsTab {...props} /> : null}
          {active === "charts" ? <ChartsTab {...props} /> : null}
          {active === "performance" ? <PerformanceTab {...props} /> : null}
          {active === "sales" ? <SalesTab {...props} /> : null}
          {active === "awareness" ? <AwarenessTab {...props} /> : null}
          {active === "activity" ? <ActivityTab {...props} /> : null}
        </div>
      </CampaignPlace>
    </PageShell>
  );
}
