"use client";

import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarIcon,
  CampaignsIcon,
  PlusIcon,
  SearchIcon,
  UsersIcon,
} from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import { Tabs } from "@/components/tabs";
import { EmptyState, PageHeader, PageShell } from "@/components/ui";
import { BrandLogo, DeadlineHint, StatusBadge, readError } from "@/components/campaigns/controls";
import {
  CAMPAIGN_INDUSTRIES,
  CAMPAIGN_PLATFORMS,
  CAMPAIGN_ROLE_META,
  OBJECTIVES,
  STATUS_META,
  formatDate,
  type CampaignStatus,
  type CampaignSummaryCard,
  type CompanyRef,
} from "@/lib/campaign-types";

type Scope = "brand" | "mine" | "drafts";

type ListResult = {
  items: CampaignSummaryCard[];
  total: number;
  page: number;
  pageCount: number;
  brands: CompanyRef[];
};

const SORTS = [
  { value: "updated", label: "Recently updated" },
  { value: "newest", label: "Newest" },
  { value: "start", label: "Starts soonest" },
  { value: "deadline", label: "Deadline soonest" },
  { value: "budget", label: "Largest budget" },
  { value: "members", label: "Most members" },
  { value: "name", label: "Name A–Z" },
];

const SCOPE_COPY: Record<Scope, { empty: string; hint: string }> = {
  brand: {
    empty: "No published campaigns yet",
    hint: "Campaigns your brands publish show here for everyone on the brand team.",
  },
  mine: {
    empty: "You are not in a campaign yet",
    hint: "Campaigns you lead or work on show here.",
  },
  drafts: {
    empty: "No drafts",
    hint: "Saved drafts stay private to your brand until you publish them.",
  },
};

const STATUS_FILTERS: CampaignStatus[] = ["recruiting", "active", "completed", "cancelled"];

export function CampaignsPage() {
  const { data: session, status: sessionStatus } = useSession();
  const { t } = usePreferences();
  const role = session?.user?.role;

  const [scope, setScope] = useState<Scope>("brand");
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [statuses, setStatuses] = useState<CampaignStatus[]>([]);
  const [objective, setObjective] = useState("");
  const [industry, setIndustry] = useState("");
  const [platform, setPlatform] = useState("");
  const [myRole, setMyRole] = useState("");
  const [brand, setBrand] = useState("");
  const [sort, setSort] = useState("updated");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<ListResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<Scope, number | undefined>>({ brand: undefined, mine: undefined, drafts: undefined });

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const filterCount = statuses.length + [objective, industry, platform, myRole, brand].filter(Boolean).length;

  useEffect(() => {
    if (role !== "brand") return;
    const controller = new AbortController();
    const params = new URLSearchParams({ scope, sort, page: String(page) });
    if (debounced) params.set("q", debounced);
    statuses.forEach((value) => params.append("status", value));
    if (objective) params.set("objective", objective);
    if (industry) params.set("industry", industry);
    if (platform) params.set("platform", platform);
    if (myRole) params.set("role", myRole);
    if (brand) params.set("brand", brand);

    async function run() {
      setLoading(true);
      try {
        const response = await fetch(`/api/campaigns?${params.toString()}`, { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error(await readError(response, t.toast.loadFailed));
        const data = (await response.json()) as ListResult;
        setResult(data);
        setError(null);
        setLoading(false);
        if (!debounced && !filterCount) setCounts((current) => ({ ...current, [scope]: data.total }));
      } catch (cause) {
        if (controller.signal.aborted) return;
        const message = cause instanceof Error ? cause.message : t.toast.loadFailed;
        setError(message);
        toast.error(message);
        setLoading(false);
      }
    }
    void run();

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, scope, sort, page, debounced, statuses, objective, industry, platform, myRole, brand, t.toast.loadFailed]);

  /* Reset to page 1 whenever the question changes. */
  function change<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  }

  function clearFilters() {
    setStatuses([]);
    setObjective("");
    setIndustry("");
    setPlatform("");
    setMyRole("");
    setBrand("");
    setQuery("");
    setPage(1);
  }

  if (sessionStatus === "loading") {
    return (
      <PageShell>
        <div className="h-72 animate-pulse rounded-panel bg-white/50" />
      </PageShell>
    );
  }

  if (role !== "brand") {
    return (
      <PageShell>
        <PageHeader eyebrow="Campaigns" title="All campaigns" description="This page is for brand teams." />
        <EmptyState
          icon={<CampaignsIcon className="h-[18px] w-[18px]" />}
          title="Looking for campaigns to join?"
          description="Brands publish their campaigns in Search. Read the brief and apply from there."
        />
        <Link href="/app/search/campaign" className="btn btn-primary mt-4">
          <SearchIcon className="h-4 w-4" /> Find campaigns
        </Link>
      </PageShell>
    );
  }

  const items = result?.items ?? [];
  const brands = result?.brands ?? [];
  const copy = SCOPE_COPY[scope];

  return (
    <PageShell>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          eyebrow="Campaigns"
          title="All campaigns"
          description="Every campaign of your brands: briefs, teams, applications and status."
        />
        <Link href="/app/campaigns/new" className="btn btn-primary">
          <PlusIcon className="h-4 w-4" /> New campaign
        </Link>
      </div>

      <div className="mt-6">
      <Tabs
        items={[
          { id: "brand", label: "Brand campaigns", count: counts.brand },
          { id: "mine", label: "I'm in", count: counts.mine },
          { id: "drafts", label: "Drafts", count: counts.drafts },
        ]}
        active={scope}
        onChange={(id) => {
          setScope(id as Scope);
          setPage(1);
          if (id === "drafts") setStatuses([]);
        }}
      />
      </div>

      <div className="card mt-5 p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input
              className="field pl-11"
              value={query}
              onChange={(event) => change(setQuery)(event.target.value)}
              placeholder="Search by name, product, brand, keyword…"
              aria-label="Search campaigns"
            />
          </div>
          <label className="flex items-center gap-2 text-[12.5px] text-ink-soft">
            <span className="whitespace-nowrap">Sort by</span>
            <select className="field w-auto py-2.5" value={sort} onChange={(event) => change(setSort)(event.target.value)}>
              {SORTS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {scope !== "drafts"
            ? STATUS_FILTERS.map((value) => {
                const activeChip = statuses.includes(value);
                return (
                  <button
                    key={value}
                    type="button"
                    className="chip"
                    data-active={activeChip}
                    aria-pressed={activeChip}
                    onClick={() => change(setStatuses)(activeChip ? statuses.filter((item) => item !== value) : [...statuses, value])}
                  >
                    {STATUS_META[value].label}
                  </button>
                );
              })
            : null}
          <FilterSelect label="Objective" value={objective} onChange={change(setObjective)} options={OBJECTIVES} />
          <FilterSelect label="Industry" value={industry} onChange={change(setIndustry)} options={CAMPAIGN_INDUSTRIES.map((v) => ({ value: v, label: v }))} />
          <FilterSelect label="Platform" value={platform} onChange={change(setPlatform)} options={CAMPAIGN_PLATFORMS.map((v) => ({ value: v, label: v }))} />
          {scope === "mine" ? (
            <FilterSelect label="My role" value={myRole} onChange={change(setMyRole)} options={[
              { value: "lead", label: CAMPAIGN_ROLE_META.lead.label },
              { value: "collaborator", label: CAMPAIGN_ROLE_META.collaborator.label },
            ]} />
          ) : null}
          {brands.length > 1 ? (
            <FilterSelect label="Brand" value={brand} onChange={change(setBrand)} options={brands.map((item) => ({ value: item.id, label: item.name }))} />
          ) : null}
          {filterCount || query ? (
            <button type="button" className="text-[12px] font-medium text-sage-dark underline-offset-2 hover:underline" onClick={clearFilters}>
              Clear all
            </button>
          ) : null}
        </div>
      </div>

      <p className="mt-5 text-[12.5px] text-ink-faint" aria-live="polite">
        {loading && !result ? t.app.loading : `${result?.total ?? 0} campaign${result?.total === 1 ? "" : "s"}`}
      </p>

      {error && !items.length ? (
        <p role="alert" className="alert alert-error mt-3">{error}</p>
      ) : null}

      {loading && !result ? (
        <div className="mt-3 grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {[0, 1, 2].map((key) => <div key={key} className="h-80 animate-pulse rounded-card bg-white/50" />)}
        </div>
      ) : null}

      {!loading && !items.length && !error ? (
        <div className="mt-3">
          <EmptyState
            icon={<CampaignsIcon className="h-[18px] w-[18px]" />}
            title={filterCount || debounced ? "Nothing matches" : copy.empty}
            description={filterCount || debounced ? "Try other words or clear a filter." : copy.hint}
          />
          {!filterCount && !debounced && scope !== "mine" ? (
            <Link href="/app/campaigns/new" className="btn btn-primary mt-4">
              <PlusIcon className="h-4 w-4" /> Create a campaign
            </Link>
          ) : null}
        </div>
      ) : null}

      {items.length ? (
        <div className={`mt-3 grid gap-4 sm:grid-cols-2 2xl:grid-cols-3 ${loading ? "opacity-60" : ""}`}>
          {items.map((card) => (
            <CampaignCard key={card.id} card={card} />
          ))}
        </div>
      ) : null}

      {result && result.pageCount > 1 ? (
        <nav aria-label="Pages" className="mt-6 flex items-center justify-center gap-2">
          <button type="button" className="icon-button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            <ArrowLeftIcon className="h-4 w-4" />
          </button>
          {Array.from({ length: result.pageCount }, (_, i) => i + 1)
            .filter((n) => n === 1 || n === result.pageCount || Math.abs(n - page) <= 1)
            .map((n, i, list) => (
              <span key={n} className="flex items-center gap-2">
                {i > 0 && n - list[i - 1] > 1 ? <span className="text-ink-faint">…</span> : null}
                <button
                  type="button"
                  className={`grid h-9 min-w-9 place-items-center rounded-full px-3 text-[13px] font-medium ${n === page ? "bg-sage text-[#ffffff]" : "border border-line bg-white text-ink-soft hover:border-moss"}`}
                  aria-current={n === page ? "page" : undefined}
                  onClick={() => setPage(n)}
                >
                  {n}
                </button>
              </span>
            ))}
          <button type="button" className="icon-button" aria-label="Next page" disabled={page >= result.pageCount} onClick={() => setPage(page + 1)}>
            <ArrowRightIcon className="h-4 w-4" />
          </button>
        </nav>
      ) : null}
    </PageShell>
  );
}

function FilterSelect({ label, value, onChange, options }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
}) {
  return (
    <select
      className={`field w-auto max-w-[180px] rounded-full py-1.5 pl-3 text-[12.5px] ${value ? "border-sage bg-mist text-sage-dark" : ""}`}
      value={value}
      aria-label={label}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">{label}: all</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </select>
  );
}

export function CampaignCard({ card }: { card: CampaignSummaryCard }) {
  const href = card.status === "draft" ? `/app/campaigns/${card.id}/edit` : `/app/campaigns/${card.id}`;

  return (
    <article className="accent-campaign card group relative flex h-full flex-col overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-lift">
      <Link href={href} className="absolute inset-0 z-0" aria-label={`Open ${card.name}`} />
      <div className="accent-gradient relative h-28 shrink-0 overflow-hidden">
        {card.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={card.coverUrl} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" referrerPolicy="no-referrer" />
        ) : (
          <div aria-hidden className="absolute inset-0">
            <div className="absolute -right-8 -top-10 h-32 w-32 rounded-full border-[16px] border-white/15" />
            <div className="absolute -bottom-12 left-8 h-24 w-24 rounded-full bg-white/20 blur-xl" />
          </div>
        )}
        <div className="absolute left-3 top-3">
          <StatusBadge status={card.status} className="bg-white/95" />
        </div>
        {card.pendingCount ? (
          <span className="absolute right-3 top-3 rounded-full bg-[#ffffff] px-2.5 py-1 text-[11px] font-semibold text-danger shadow-soft">
            {card.pendingCount} to review
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col px-5 pb-5">
        <div className="relative z-10 -mt-6 flex items-end justify-between gap-2">
          <span className="rounded-2xl ring-4 ring-white">
            <BrandLogo brand={card.brand} />
          </span>
          {card.myRole ? (
            <span className="flex items-center gap-1.5">
              {card.status !== "draft" ? (
                <Link
                  href={`/app/campaigns/${card.id}/dashboard`}
                  className="mb-0.5 inline-flex items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-sage-dark transition-colors hover:border-moss"
                  aria-label={`Open the dashboard of ${card.name}`}
                >
                  <LayoutDashboard className="h-3 w-3" /> Dashboard
                </Link>
              ) : null}
              <span className="tag mb-0.5">{CAMPAIGN_ROLE_META[card.myRole].label}</span>
            </span>
          ) : null}
        </div>
        <p className="mt-2 truncate text-[11.5px] font-medium text-ink-faint">{card.brand.name}</p>
        <h3 className="mt-0.5 line-clamp-1 text-[15.5px] font-semibold text-ink">{card.name}</h3>
        {card.headline ? <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-ink-soft">{card.headline}</p> : null}

        {card.objective || card.platforms.length ? (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {[card.objective, ...card.platforms.slice(0, 2)].filter(Boolean).map((tag) => (
              <li key={tag} className="rounded-full border border-line bg-cream px-2.5 py-1 text-[11px] font-medium text-ink-soft">{tag}</li>
            ))}
          </ul>
        ) : null}

        {card.status === "draft" ? (
          <div className="mt-auto pt-4">
            <div className="flex justify-between text-[11.5px] text-ink-faint">
              <span>Draft · {card.completion}% complete</span>
              <span>Updated {formatDate(card.updatedAt)}</span>
            </div>
            <div className="progress mt-1.5"><div className="progress-fill" style={{ width: `${card.completion}%` }} /></div>
          </div>
        ) : (
          <div className="mt-auto pt-4">
            <div className="grid grid-cols-3 divide-x divide-line rounded-2xl border border-line bg-cream py-2.5 text-center">
              <Stat icon={<CalendarIcon className="h-3 w-3" />} label={card.estimated ? "Starts (est.)" : "Starts"} value={card.startDate ? formatDate(card.startDate) : "—"} />
              <Stat label="Budget" value={card.budgetLabel.replace("Budget ", "")} />
              <Stat icon={<UsersIcon className="h-3 w-3" />} label="Members" value={String(card.memberCount)} />
            </div>
            <div className="mt-2 min-h-[18px]">
              <DeadlineHint date={card.applicationDeadline} zone={card.timezone} status={card.status} />
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="min-w-0 px-2">
      <p className="accent-text truncate text-[13px] font-semibold">{value}</p>
      <p className="mt-0.5 flex items-center justify-center gap-1 truncate text-[10.5px] text-ink-faint">{icon}{label}</p>
    </div>
  );
}
