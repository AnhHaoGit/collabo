"use client";

import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "react-toastify";
import { Avatar } from "@/components/avatar";
import { FavouriteButton } from "@/components/favourite-button";
import { Chips } from "@/components/form/chip-select";
import { SectionCard } from "@/components/form/fields";
import { Gallery } from "@/components/gallery";
import {
  ArrowLeftIcon,
  ArrowUpRightIcon,
  CalendarIcon,
  ChartIcon,
  CheckCircleIcon,
  ClockIcon,
  FileIcon,
  LinkIcon,
  MailIcon,
  PencilIcon,
  PhoneIcon,
  ShieldIcon,
  SparklesIcon,
  UsersIcon,
  TrashIcon,
} from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import { Tabs } from "@/components/tabs";
import { MetaEmpty, PageShell, StatTile } from "@/components/ui";
import {
  BrandLogo,
  DeadlineHint,
  Modal,
  StatusBadge,
  formatBytes,
  readError,
} from "@/components/campaigns/controls";
import { MoneyInput } from "@/components/campaigns/money";
import {
  APPLICATION_STATUS_LABEL,
  CAMPAIGN_ROLE_META,
  COMPENSATION_MODELS,
  CREATOR_TIERS,
  OBJECTIVES,
  PARTNER_TYPES,
  PUBLISHED_STATUSES,
  SAMPLE_RETURN,
  STATUS_META,
  TARGET_GENDERS,
  USAGE_RIGHTS,
  daysUntil,
  formatDate,
  labelOf,
  APPLY_LIMITS,
  applicationIssues,
  type ActivityEntry,
  type ApplicationInput,
  type CampaignStatus,
  type CampaignView,
} from "@/lib/campaign-types";
import { timezoneShort } from "@/lib/profile";
import { exampleAmount, formatAmount, formatCount, formatMoney, isCurrency } from "@/lib/money";
import { openFileHref } from "@/lib/chat-types";

type Detail = { campaign: CampaignView; activity: ActivityEntry[] };

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="info-tile">
      <p className="meta-label mb-2">{label}</p>
      <div className="meta-value">{children}</div>
    </div>
  );
}

function List({ items, empty }: { items: string[]; empty: string }) {
  return items.length ? <Chips items={items} /> : <MetaEmpty>{empty}</MetaEmpty>;
}

/** Outside the dashboard the page has its own shell; inside, it is just the content. */
function Frame({ embedded, children }: { embedded?: boolean; children: ReactNode }) {
  return embedded ? <div className="min-w-0">{children}</div> : <PageShell>{children}</PageShell>;
}

export function CampaignDetail({
  campaignId,
  backHref = "/app/campaigns",
  backLabel = "All campaigns",
  embedded = false,
}: {
  campaignId: string;
  backHref?: string;
  backLabel?: string;
  /** Shown inside the campaign dashboard: no page shell or back link. */
  embedded?: boolean;
}) {
  const router = useRouter();
  const { t } = usePreferences();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("overview");
  const [busy, setBusy] = useState<string | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);

  const load = useCallback(
    async (countView = false) => {
      try {
        const response = await fetch(`/api/campaigns/${campaignId}${countView ? "?view=1" : ""}`, { cache: "no-store" });
        if (!response.ok) throw new Error(await readError(response, t.toast.loadFailed));
        setDetail((await response.json()) as Detail);
        setError(null);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : t.toast.loadFailed);
      } finally {
        setLoading(false);
      }
    },
    [campaignId, t.toast.loadFailed],
  );

  useEffect(() => {
    async function run() {
      await load(true);
    }
    void run();
  }, [load]);

  if (loading) {
    return (
      <Frame embedded={embedded}>
        <div className="h-72 animate-pulse rounded-panel bg-white/50" />
        <div className="mt-5 h-96 animate-pulse rounded-panel bg-white/50" />
      </Frame>
    );
  }

  if (!detail) {
    return (
      <Frame embedded={embedded}>
        <p role="alert" className="alert alert-error">{error ?? t.toast.loadFailed}</p>
        <Link href={backHref} className="btn btn-secondary mt-4">{backLabel}</Link>
      </Frame>
    );
  }

  const { campaign, activity } = detail;
  const f = campaign.fields;
  const viewer = campaign.viewer;
  const isLead = viewer.role === "lead";
  const isMember = Boolean(viewer.role);
  const canSeeTeam = isMember || viewer.sameBrand;
  const primaryKpi = f.goals.kpis.find((kpi) => kpi.primary) ?? f.goals.kpis[0];
  const deadline = daysUntil(f.timeline.applicationDeadline, f.overview.timezone);

  const kpiText = (target: number | null, unit: string) => (!target ? "—" : isCurrency(unit) ? formatMoney(target, f.overview.currency) : formatCount(target, f.overview.currency));

  async function duplicate() {
    setBusy("duplicate");
    const response = await fetch(`/api/campaigns/${campaignId}/duplicate`, { method: "POST" });
    if (!response.ok) {
      toast.error(await readError(response, t.toast.saveFailed));
      setBusy(null);
      return;
    }
    const data = (await response.json()) as { id: string };
    toast.success("Copied into a new draft.");
    router.push(`/app/campaigns/${data.id}/edit`);
  }

  async function changeStatus(status: CampaignStatus) {
    setBusy("status");
    const response = await fetch(`/api/campaigns/${campaignId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!response.ok) {
      toast.error(await readError(response, t.toast.saveFailed));
    } else {
      setDetail((await response.json()) as Detail);
      toast.success(`Status changed to ${STATUS_META[status].label}.`);
      setStatusOpen(false);
    }
    setBusy(null);
  }

  async function withdraw() {
    setBusy("withdraw");
    const response = await fetch(`/api/campaigns/${campaignId}/applications`, { method: "DELETE" });
    if (!response.ok) toast.error(await readError(response, t.toast.saveFailed));
    else {
      toast.success("Application withdrawn.");
      await load();
    }
    setBusy(null);
  }

  async function respondInvite(accept: boolean) {
    setBusy("invite");
    const response = await fetch(`/api/campaigns/${campaignId}/invites/respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accept }),
    });
    if (!response.ok) toast.error(await readError(response, t.toast.saveFailed));
    else {
      toast.success(accept ? "Welcome aboard! You joined the campaign." : "Invitation declined.");
      await load();
    }
    setBusy(null);
  }

  async function leave(userId: string) {
    setBusy("leave");
    const response = await fetch(`/api/campaigns/${campaignId}/members?userId=${encodeURIComponent(userId)}`, { method: "DELETE" });
    if (!response.ok) toast.error(await readError(response, t.toast.saveFailed));
    else {
      toast.success("You left the campaign.");
      setLeaveOpen(false);
      /* The dashboard and private campaigns are closed to them now. */
      if (embedded || detail?.campaign.fields.resources.visibility === "brand_only") router.push("/app");
      else await load();
    }
    setBusy(null);
  }

  async function share() {
    const url = `${window.location.origin}/app/search/campaign/${campaignId}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied.");
    } catch {
      toast.error("Could not copy the link.");
    }
  }

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "products", label: "Products", count: f.products.items.length },
    { id: "brief", label: "Brief & partners" },
    { id: "budget", label: "Budget & timeline" },
    { id: "files", label: "Files", count: f.resources.files.length },
    ...(isMember ? [{ id: "activity", label: "Activity" }] : []),
  ];
  const activeTab = tabs.some((item) => item.id === tab) ? tab : "overview";

  return (
    <Frame embedded={embedded}>
      {embedded ? null : (
        <Link href={backHref} className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark">
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          {backLabel}
        </Link>
      )}

      <section className="accent-campaign @container mt-4 overflow-hidden rounded-panel border border-line bg-white shadow-soft">
        <div className="accent-gradient relative h-36 w-full sm:h-52">
          {f.overview.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={f.overview.coverUrl} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
          ) : (
            <div aria-hidden className="absolute inset-0">
              <div className="absolute -right-10 -top-16 h-56 w-56 rounded-full border-[28px] border-white/15" />
              <div className="absolute -bottom-16 left-1/4 h-40 w-40 rounded-full bg-white/20 blur-2xl" />
            </div>
          )}
          <div className="absolute left-4 top-4 flex flex-wrap gap-2 sm:left-6">
            <StatusBadge status={campaign.status} className="bg-white/95" />
            {f.resources.visibility === "brand_only" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-ink-soft">
                <ShieldIcon className="h-3 w-3" /> Brand only
              </span>
            ) : null}
          </div>
        </div>

        <div className="px-5 pb-6 sm:px-8 sm:pb-7">
          <div className="relative z-10 -mt-10 flex items-end gap-3 sm:-mt-12">
            <span className="rounded-3xl ring-4 ring-white">
              <BrandLogo brand={campaign.brand} size="lg" />
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
            <div className="min-w-0">
              <Link href={`/app/search/brand/${campaign.brand.id}`} className="text-[12.5px] font-medium text-ink-faint hover:text-sage-dark">
                {campaign.brand.name}
              </Link>
              <h1 className="mt-0.5 break-words text-[1.7rem] font-light leading-[1.15] tracking-[-0.03em] text-ink sm:text-[2.1rem]">
                {f.overview.name}
              </h1>
              <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-ink-soft">{f.overview.headline}</p>
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-faint">
                <span>By {campaign.createdBy.username}</span>
                {campaign.publishedAt ? <span>Published {formatDate(campaign.publishedAt)}</span> : null}
                <span>Updated {formatDate(campaign.updatedAt)}</span>
                {isMember ? <span>{campaign.views} view{campaign.views === 1 ? "" : "s"}</span> : null}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isMember && campaign.status !== "draft" && f.resources.visibility === "public" ? (
                <FavouriteButton kind="campaign" targetId={campaign.id} />
              ) : null}
              <button type="button" className="btn btn-secondary btn-sm" onClick={share}>
                <LinkIcon className="h-3.5 w-3.5" /> Share
              </button>
              {isLead ? (
                <>
                  <Link href={`/app/campaigns/${campaign.id}/edit`} className="btn btn-secondary btn-sm">
                    <PencilIcon className="h-3.5 w-3.5" /> Edit
                  </Link>
                  {campaign.status !== "draft" ? (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStatusOpen(true)}>
                      <ChartIcon className="h-3.5 w-3.5" /> Status
                    </button>
                  ) : null}
                </>
              ) : null}
              {viewer.sameBrand ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={duplicate} disabled={busy === "duplicate"}>
                  {busy === "duplicate" ? "Copying…" : "Duplicate"}
                </button>
              ) : null}
              {isMember && campaign.status !== "draft" && !embedded ? (
                <Link href={`/app/campaigns/${campaign.id}/dashboard`} className="btn btn-secondary btn-sm">
                  <LayoutDashboard className="h-3.5 w-3.5" /> Dashboard
                </Link>
              ) : null}
              {canSeeTeam ? (
                <Link href={`/app/campaigns/${campaign.id}/members`} className="btn btn-primary btn-sm">
                  <UsersIcon className="h-3.5 w-3.5" /> Members
                  {isLead && campaign.pendingCount ? (
                    <span className="ml-1 rounded-full bg-[#ffffff] px-1.5 text-[10.5px] font-bold text-danger">{campaign.pendingCount}</span>
                  ) : null}
                </Link>
              ) : null}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-2.5 @md:grid-cols-2 @4xl:grid-cols-4">
            <StatTile icon={<SparklesIcon className="h-[18px] w-[18px]" />} label="Objective" value={labelOf(OBJECTIVES, f.overview.objective) || "—"} />
            <StatTile icon={<ChartIcon className="h-[18px] w-[18px]" />} label="Budget" value={campaign.full ? formatMoney(f.budget.total, f.overview.currency) : campaign.budgetText} />
            <StatTile icon={<CalendarIcon className="h-[18px] w-[18px]" />} label={f.timeline.estimated ? "Dates (estimated)" : "Dates"} value={`${formatDate(f.timeline.startDate)} – ${formatDate(f.timeline.endDate)}`} />
            <StatTile icon={<UsersIcon className="h-[18px] w-[18px]" />} label="Members" value={`${campaign.memberCount}${f.requirements.creatorCount ? ` / ${f.requirements.creatorCount} wanted` : ""}`} />
          </div>
        </div>
      </section>

      <div className="mt-5">
        <Tabs items={tabs} active={activeTab} onChange={setTab} />
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          {activeTab === "overview" ? (
            <>
              <SectionCard title="About the campaign">
                <p className="whitespace-pre-line text-[14px] leading-[1.7] text-ink-soft">{f.overview.description || "No description yet."}</p>
                {f.overview.tags.length ? <div className="mt-4"><Chips items={f.overview.tags} /></div> : null}
              </SectionCard>

              <SectionCard title="Goals & KPIs">
                {primaryKpi ? (
                  <div className="accent-campaign accent-soft rounded-2xl p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em]">Main KPI</p>
                    <p className="mt-1 text-[1.6rem] font-semibold leading-tight">
                      {kpiText(primaryKpi.target, primaryKpi.unit)} <span className="text-[14px] font-medium">{isCurrency(primaryKpi.unit) ? "" : primaryKpi.unit}</span>
                    </p>
                    <p className="text-[13px]">{primaryKpi.metric}</p>
                  </div>
                ) : null}
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {f.goals.kpis.filter((kpi) => kpi !== primaryKpi).map((kpi) => (
                    <div key={kpi.id} className="info-tile">
                      <p className="meta-label">{kpi.metric}</p>
                      <p className="mt-1 text-[16px] font-semibold text-ink">{kpiText(kpi.target, kpi.unit)} <span className="text-[12px] font-normal text-ink-faint">{isCurrency(kpi.unit) ? "" : kpi.unit}</span></p>
                    </div>
                  ))}
                  <Fact label="Other objectives"><List items={f.overview.secondaryObjectives.map((v) => labelOf(OBJECTIVES, v))} empty="None" /></Fact>
                  <Fact label="Tracked with"><List items={f.goals.measurement} empty="Not set" /></Fact>
                </div>
                {f.goals.successDefinition ? <p className="mt-3 whitespace-pre-line text-[13.5px] leading-relaxed text-ink-soft"><span className="font-medium text-ink">Success: </span>{f.goals.successDefinition}</p> : null}
              </SectionCard>

              <SectionCard title="Target audience">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Fact label="Age">{f.audience.ageMin}–{f.audience.ageMax >= 65 ? "65+" : f.audience.ageMax}</Fact>
                  <Fact label="Gender">{labelOf(TARGET_GENDERS, f.audience.gender)}</Fact>
                  <Fact label="Areas"><List items={f.audience.locations} empty="Not set" /></Fact>
                  <Fact label="Interests"><List items={f.audience.interests} empty="Not set" /></Fact>
                  <Fact label="Income"><List items={f.audience.incomeLevels} empty="Not set" /></Fact>
                  <Fact label="Industry"><List items={f.overview.industries} empty="Not set" /></Fact>
                </div>
                {f.audience.persona ? <p className="mt-3 whitespace-pre-line text-[13.5px] leading-relaxed text-ink-soft"><span className="font-medium text-ink">Persona: </span>{f.audience.persona}</p> : null}
                {f.audience.painPoints ? <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-ink-soft"><span className="font-medium text-ink">Problems: </span>{f.audience.painPoints}</p> : null}
              </SectionCard>
            </>
          ) : null}

          {activeTab === "products" ? (
            f.products.items.map((product) => (
              <SectionCard key={product.id} title={product.name} description={product.category}>
                <p className="whitespace-pre-line text-[14px] leading-[1.7] text-ink-soft">{product.description}</p>
                {product.sellingPoints.length ? (
                  <ul className="mt-3 grid gap-1.5">
                    {product.sellingPoints.map((point) => (
                      <li key={point} className="flex items-start gap-2 text-[13.5px] text-ink"><CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-sage" />{point}</li>
                    ))}
                  </ul>
                ) : null}
                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  <Fact label="Retail price">{formatMoney(product.price, f.overview.currency)}</Fact>
                  <Fact label="Samples">{product.sampleProvided ? `${product.sampleQuantity ?? 1} per partner · ${labelOf(SAMPLE_RETURN, product.sampleReturn).toLowerCase()}` : "No samples"}</Fact>
                </div>
                {product.links.length ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {product.links.map((link) => (
                      <a key={link.url} href={link.url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                        {link.platform} <ArrowUpRightIcon className="h-3.5 w-3.5" />
                      </a>
                    ))}
                  </div>
                ) : null}
                <div className="mt-4">
                  <Gallery items={product.media} emptyText="No photos or videos." />
                </div>
              </SectionCard>
            ))
          ) : null}

          {activeTab === "brief" ? (
            <>
              <SectionCard title="Content & format">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Fact label="Platforms"><List items={f.content.platforms} empty="Not set" /></Fact>
                  <Fact label="Tone"><List items={f.content.tones} empty="Not set" /></Fact>
                </div>
                <div className="mt-3 overflow-x-auto rounded-2xl border border-line">
                  <table className="w-full min-w-[420px] text-left text-[13px]">
                    <thead className="bg-cream text-[11px] uppercase tracking-[0.1em] text-ink-faint">
                      <tr><th className="px-4 py-2.5 font-medium">Platform</th><th className="px-4 py-2.5 font-medium">Format</th><th className="px-4 py-2.5 font-medium">Qty</th><th className="px-4 py-2.5 font-medium">Notes</th></tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {f.content.deliverables.map((row) => (
                        <tr key={row.id}><td className="px-4 py-2.5 text-ink">{row.platform}</td><td className="px-4 py-2.5 text-ink">{row.format}</td><td className="px-4 py-2.5 text-ink">{row.quantity}</td><td className="px-4 py-2.5 text-ink-soft">{row.notes || "—"}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-4 rounded-2xl border border-line bg-cream/60 p-4">
                  <p className="meta-label">Key message</p>
                  <p className="mt-1 text-[15px] font-medium text-ink">“{f.content.keyMessage}”</p>
                </div>
                {f.content.brief ? <p className="mt-3 whitespace-pre-line text-[13.5px] leading-relaxed text-ink-soft">{f.content.brief}</p> : null}
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  <Fact label="Do"><List items={f.content.dos} empty="—" /></Fact>
                  <Fact label="Don't"><List items={f.content.donts} empty="—" /></Fact>
                  <Fact label="Hashtags"><List items={f.content.hashtags} empty="—" /></Fact>
                  <Fact label="Tag accounts"><List items={f.content.mentions} empty="—" /></Fact>
                  <Fact label="Draft review">{f.content.draftReview ? `Yes · up to ${f.content.maxRevisions ?? 0} rounds of changes` : "No, post directly"}</Fact>
                  <Fact label="Ad label">{f.content.adDisclosure ? "Required" : "Not required"}</Fact>
                </div>
                {f.content.references.length ? (
                  <div className="mt-3">
                    <p className="meta-label mb-2">References</p>
                    <ul className="grid gap-1.5">
                      {f.content.references.map((link) => (
                        <li key={link}><a href={link} target="_blank" rel="noreferrer" className="link break-all text-[13px]">{link}</a></li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </SectionCard>

              <SectionCard title="Who we are looking for">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Fact label="Partners"><List items={f.requirements.partnerTypes.map((v) => labelOf(PARTNER_TYPES, v))} empty="Anyone" /></Fact>
                  <Fact label="Creator size"><List items={f.requirements.tiers.map((v) => labelOf(CREATOR_TIERS, v))} empty="Any size" /></Fact>
                  <Fact label="Min followers">{f.requirements.minFollowers ? formatCount(f.requirements.minFollowers, f.overview.currency) : "No minimum"}</Fact>
                  <Fact label="Min engagement">{f.requirements.minEngagementRate ? `${f.requirements.minEngagementRate}%` : "No minimum"}</Fact>
                  <Fact label="Niches"><List items={f.requirements.niches} empty="Any" /></Fact>
                  <Fact label="Location"><List items={f.requirements.locations} empty="Anywhere" /></Fact>
                  <Fact label="Languages"><List items={f.requirements.languages} empty="Any" /></Fact>
                  <Fact label="Exclusivity">{f.requirements.exclusivityDays ? `${f.requirements.exclusivityDays} days` : "None"}</Fact>
                  <Fact label="Competitors to avoid"><List items={f.requirements.competitors} empty="None" /></Fact>
                  <Fact label="Usage rights">{labelOf(USAGE_RIGHTS, f.requirements.usageRights)}{f.requirements.usageRights !== "none" && f.requirements.usageMonths ? ` · ${f.requirements.usageMonths} months` : ""}</Fact>
                </div>
              </SectionCard>
            </>
          ) : null}

          {activeTab === "budget" ? (
            <>
              <SectionCard title="Budget & pay">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Fact label="Total budget">{campaign.full ? formatMoney(f.budget.total, f.overview.currency) : campaign.budgetText}</Fact>
                  <Fact label="Currency">{f.overview.currency}</Fact>
                  <Fact label="Pay model">{labelOf(COMPENSATION_MODELS, f.budget.compensationModel)}</Fact>
                  <Fact label="Fee per partner">{f.budget.feeMin || f.budget.feeMax ? `${formatMoney(f.budget.feeMin, f.overview.currency)} – ${formatMoney(f.budget.feeMax, f.overview.currency)}` : "Discussed per partner"}</Fact>
                  {f.budget.commissionRate ? <Fact label="Commission">{f.budget.commissionRate}% per order</Fact> : null}
                </div>
                {campaign.full ? (
                  <>
                    {f.budget.allocation.length ? (
                      <div className="mt-4">
                        <p className="meta-label mb-2">Budget split</p>
                        <ul className="grid gap-2">
                          {f.budget.allocation.map((line) => {
                            const share = f.budget.total && line.amount ? Math.round((line.amount / f.budget.total) * 100) : 0;
                            return (
                              <li key={line.id}>
                                <div className="flex justify-between text-[13px]"><span className="text-ink">{line.label}</span><span className="text-ink-soft">{formatMoney(line.amount, f.overview.currency)} · {share}%</span></div>
                                <div className="progress mt-1"><div className="progress-fill" style={{ width: `${Math.min(100, share)}%` }} /></div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ) : null}
                    {f.budget.paymentTerms ? <p className="mt-4 whitespace-pre-line text-[13.5px] leading-relaxed text-ink-soft"><span className="font-medium text-ink">Payment terms: </span>{f.budget.paymentTerms}</p> : null}
                    {f.budget.paymentStages.length ? (
                      <ol className="mt-3 grid gap-2">
                        {f.budget.paymentStages.map((stage, i) => (
                          <li key={stage.id} className="flex items-center gap-3 rounded-2xl border border-line px-3.5 py-2.5 text-[13px]">
                            <span className="step-dot" data-done="true">{i + 1}</span>
                            <span className="flex-1 text-ink">{stage.label || "Stage"} <span className="text-ink-faint">· {stage.due}</span></span>
                            <span className="font-semibold text-ink">{stage.percent ?? 0}%</span>
                          </li>
                        ))}
                      </ol>
                    ) : null}
                  </>
                ) : (
                  <p className="mt-4 flex items-start gap-2 text-[12.5px] text-ink-faint"><ShieldIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />The budget split and payment terms are shared with campaign members.</p>
                )}
              </SectionCard>

              <SectionCard title="Timeline" description={`Days follow ${timezoneShort(f.overview.timezone)}.${f.timeline.estimated ? " Dates are estimates and may move." : ""}`}>
                <ol className="relative ml-2 border-l border-line pl-5">
                  {[
                    ...(f.timeline.applicationDeadline ? [{ id: "deadline", name: "Applications close", date: f.timeline.applicationDeadline, owner: "", notes: "" }] : []),
                    { id: "start", name: "Campaign starts", date: f.timeline.startDate, owner: "", notes: "" },
                    ...f.timeline.milestones,
                    { id: "end", name: "Campaign ends", date: f.timeline.endDate, owner: "", notes: "" },
                  ]
                    .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"))
                    .map((item) => {
                      const past = (daysUntil(item.date, f.overview.timezone) ?? 1) < 0;
                      return (
                        <li key={item.id} className="relative pb-5 last:pb-0">
                          <span className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full ring-4 ring-white ${past ? "bg-sage" : "bg-line"}`} />
                          <p className="text-[12px] text-ink-faint">{formatDate(item.date)}{item.owner ? ` · ${item.owner}` : ""}</p>
                          <p className="text-[13.5px] font-medium text-ink">{item.name}</p>
                          {item.notes ? <p className="text-[12.5px] text-ink-soft">{item.notes}</p> : null}
                        </li>
                      );
                    })}
                </ol>
              </SectionCard>
            </>
          ) : null}

          {activeTab === "files" ? (
            <SectionCard title="Files" description={campaign.full ? "Members see every file." : "Some files are only for campaign members."}>
              {f.resources.files.length ? (
                <ul className="grid gap-2">
                  {f.resources.files.map((file) => (
                    <li key={file.id}>
                      <a href={openFileHref(file.url, file.name)} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl border border-line px-3.5 py-3 transition-colors hover:border-moss hover:bg-cream/60">
                        <span className="icon-chip h-9 w-9 shrink-0"><FileIcon className="h-4 w-4" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-medium text-ink">{file.name}</span>
                          <span className="block text-[11.5px] text-ink-faint">{formatBytes(file.size)}{file.access === "members" ? " · Members only" : ""}</span>
                        </span>
                        <ArrowUpRightIcon className="h-4 w-4 text-ink-faint" />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <MetaEmpty>No files shared.</MetaEmpty>
              )}
              {campaign.full && f.resources.internalNotes ? (
                <div className="mt-4 rounded-2xl border border-dashed border-line p-4">
                  <p className="meta-label">Internal notes · members only</p>
                  <p className="mt-1 whitespace-pre-line text-[13.5px] text-ink-soft">{f.resources.internalNotes}</p>
                </div>
              ) : null}
            </SectionCard>
          ) : null}

          {activeTab === "activity" ? (
            <SectionCard title="Activity" description="The latest changes, newest first.">
              {activity.length ? (
                <ul className="grid gap-3">
                  {activity.map((entry, i) => (
                    <li key={`${entry.at}-${i}`} className="flex items-start gap-3 text-[13px]">
                      <ClockIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-faint" />
                      <span className="flex-1 text-ink-soft"><span className="font-medium text-ink">{entry.actor}</span> {entry.text}</span>
                      <span className="shrink-0 text-[11.5px] text-ink-faint">{formatDate(entry.at)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <MetaEmpty>Nothing yet.</MetaEmpty>
              )}
            </SectionCard>
          ) : null}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-6">
          <ApplyCard
            campaign={campaign}
            deadline={deadline}
            busy={busy}
            onApply={() => setApplyOpen(true)}
            onWithdraw={withdraw}
            onLeave={() => setLeaveOpen(true)}
            onRespond={respondInvite}
          />

          {campaign.lockedAgency ? (
            <section className="card p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">Partner agency</p>
              <Link href={`/app/search/agency/${campaign.lockedAgency.id}`} className="mt-3 flex items-center gap-3 rounded-2xl transition-opacity hover:opacity-85">
                <BrandLogo brand={campaign.lockedAgency} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold text-ink">{campaign.lockedAgency.name}</p>
                  <p className="text-[12px] text-ink-faint">Collaborating on this campaign</p>
                </div>
              </Link>
              <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">Only members of {campaign.lockedAgency.name} can join as an agency.</p>
            </section>
          ) : null}

          <SectionCard title="Contact">
            {campaign.contact ? (
              <div>
                <div className="flex items-center gap-3">
                  <Avatar src={campaign.contact.avatarUrl} name={campaign.contact.username} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-ink">{campaign.contact.username}</p>
                    <p className="text-[12px] text-ink-faint">{campaign.brand.name}</p>
                  </div>
                </div>
                <div className="mt-4 grid gap-2 text-[13px]">
                  {campaign.contact.email ? <a href={`mailto:${campaign.contact.email}`} className="flex items-center gap-2 text-ink-soft hover:text-sage-dark"><MailIcon className="h-4 w-4" />{campaign.contact.email}</a> : null}
                  {f.resources.contactPhone ? <a href={`tel:${f.resources.contactPhone}`} className="flex items-center gap-2 text-ink-soft hover:text-sage-dark"><PhoneIcon className="h-4 w-4" />{f.resources.contactPhone}</a> : null}
                  {f.resources.contactZalo ? <p className="flex items-center gap-2 text-ink-soft"><span className="grid h-4 w-4 place-items-center rounded bg-[#0068ff] text-[8px] font-bold text-[#ffffff]">Z</span>{f.resources.contactZalo}</p> : null}
                </div>
                {!campaign.full && !campaign.viewer.sameBrand ? <p className="text-[12.5px] leading-relaxed text-ink-soft">Email and phone open when you join the campaign.</p> : null}
                <Link href={`/app/search/staff/${campaign.contact.id}`} className="btn btn-secondary btn-sm mt-4">View profile</Link>
              </div>
            ) : (
              <MetaEmpty>No contact yet.</MetaEmpty>
            )}
          </SectionCard>

          <SectionCard title="Campaign Leads">
            <ul className="grid gap-2.5">
              {campaign.leads.map((lead) => (
                <li key={lead.id} className="flex items-center gap-2.5">
                  <Avatar src={lead.avatarUrl} name={lead.username} size="sm" />
                  <span className="truncate text-[13px] font-medium text-ink">{lead.username}</span>
                  {lead.id === campaign.createdBy.id ? <span className="tag ml-auto">Owner</span> : null}
                </li>
              ))}
            </ul>
          </SectionCard>
        </aside>
      </div>

      <ApplyModal
        open={applyOpen}
        campaign={campaign}
        onClose={() => setApplyOpen(false)}
        onDone={async () => {
          setApplyOpen(false);
          await load();
        }}
      />

      <Modal
        open={statusOpen}
        onClose={() => setStatusOpen(false)}
        icon={<ChartIcon className="h-[18px] w-[18px]" />}
        title="Change status"
        description="Closing a campaign also closes every waiting application."
      >
        <div className="grid gap-2">
          {PUBLISHED_STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              disabled={busy === "status" || status === campaign.status}
              onClick={() => changeStatus(status)}
              className="flex items-center justify-between gap-3 rounded-2xl border border-line px-4 py-3 text-left transition-colors hover:border-moss disabled:opacity-60"
            >
              <span>
                <StatusBadge status={status} />
                <span className="mt-1 block text-[12px] text-ink-faint">{STATUS_META[status].hint}</span>
              </span>
              {status === campaign.status ? <span className="text-[11.5px] font-medium text-ink-faint">Current</span> : null}
            </button>
          ))}
        </div>
      </Modal>

      <Modal
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title="Leave this campaign?"
        description="You lose access to member-only details. You can apply again while it is open."
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setLeaveOpen(false)}>Stay</button>
            <button type="button" className="btn btn-primary bg-danger" onClick={() => leave(viewerIdFrom(campaign))} disabled={busy === "leave"}>
              {busy === "leave" ? "Leaving…" : "Leave"}
            </button>
          </>
        }
      />
    </Frame>
  );
}

/* The API never sends the viewer id, so the leave call uses "me". */
function viewerIdFrom(campaign: CampaignView): string {
  return campaign.viewer.role ? "me" : "";
}

function ApplyCard({ campaign, deadline, busy, onApply, onWithdraw, onLeave, onRespond }: {
  campaign: CampaignView;
  deadline: number | null;
  busy: string | null;
  onApply: () => void;
  onWithdraw: () => void;
  onLeave: () => void;
  onRespond: (accept: boolean) => void;
}) {
  const viewer = campaign.viewer;
  const f = campaign.fields;

  if (viewer.role) {
    return (
      <div className="card p-5">
        <div className="flex items-center gap-3">
          <span className="icon-chip"><CheckCircleIcon className="h-[18px] w-[18px]" /></span>
          <div>
            <p className="text-[14px] font-semibold text-ink">You are a {CAMPAIGN_ROLE_META[viewer.role].label}</p>
            <p className="text-[12px] text-ink-faint">{CAMPAIGN_ROLE_META[viewer.role].hint}</p>
          </div>
        </div>
        {!viewer.isCreator ? (
          <button type="button" className="mt-4 text-[12px] font-medium text-ink-faint hover:text-danger" onClick={onLeave}>
            Leave campaign
          </button>
        ) : null}
      </div>
    );
  }

  const application = viewer.application;

  if (viewer.invite) {
    const invite = viewer.invite;
    return (
      <div className="accent-campaign card overflow-hidden">
        <div className="accent-gradient px-5 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#ffffff]/85">You are invited</p>
          <p className="mt-1 text-[15px] font-semibold text-[#ffffff]">{invite.invitedBy.username} wants you on this campaign</p>
        </div>
        <div className="p-5">
          {invite.message ? <p className="whitespace-pre-line rounded-xl bg-cream px-3.5 py-3 text-[13px] leading-relaxed text-ink-soft">“{invite.message}”</p> : null}
          <dl className="mt-3 grid gap-1.5 text-[12.5px]">
            {invite.offeredFee !== null ? (
              <div className="flex justify-between gap-3"><dt className="text-ink-faint">Offered fee</dt><dd className="font-semibold text-ink">{formatMoney(invite.offeredFee, invite.campaign.currency)}</dd></div>
            ) : null}
            {invite.company ? (
              <div className="flex justify-between gap-3"><dt className="text-ink-faint">Joining for</dt><dd className="font-semibold text-ink">{invite.company.name}</dd></div>
            ) : null}
            <div className="flex justify-between gap-3"><dt className="text-ink-faint">Sent</dt><dd className="text-ink">{formatDate(invite.createdAt)}</dd></div>
          </dl>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-secondary" disabled={busy === "invite"} onClick={() => onRespond(false)}>Decline</button>
            <button type="button" className="btn btn-primary" disabled={busy === "invite"} onClick={() => onRespond(true)}>
              {busy === "invite" ? "Saving…" : "Accept"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="accent-campaign card overflow-hidden">
      <div className="accent-gradient px-5 py-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#ffffff]/85">Join this campaign</p>
        <p className="mt-1 text-[15px] font-semibold text-[#ffffff]">
          {campaign.status === "recruiting" && deadline !== null && deadline >= 0
            ? deadline === 0 ? "Applications close today" : `${deadline} day${deadline === 1 ? "" : "s"} left to apply`
            : STATUS_META[campaign.status].label}
        </p>
      </div>
      <div className="p-5">
        {application?.status === "pending" ? (
          <>
            <p className="flex items-center gap-2 text-[13.5px] font-medium text-ink"><ClockIcon className="h-4 w-4 text-[#b45309]" />{APPLICATION_STATUS_LABEL.pending}</p>
            <p className="mt-1 text-[12.5px] text-ink-faint">A Campaign Lead will answer soon.</p>
            <button type="button" className="btn btn-secondary btn-sm mt-4" onClick={onWithdraw} disabled={busy === "withdraw"}>
              {busy === "withdraw" ? "Withdrawing…" : "Withdraw application"}
            </button>
          </>
        ) : (
          <>
            {application && application.status !== "withdrawn" ? (
              <div className="mb-3 rounded-xl bg-cream px-3 py-2.5 text-[12.5px] text-ink-soft">
                <p className="font-medium text-ink">Last application: {APPLICATION_STATUS_LABEL[application.status]}</p>
                {application.reason ? <p className="mt-0.5">{application.reason}</p> : null}
              </div>
            ) : null}
            {viewer.canApply ? (
              <>
                <p className="text-[12.5px] leading-relaxed text-ink-soft">
                  Send a short note. {f.resources.applicationQuestions.length ? `The brand also asks ${f.resources.applicationQuestions.length} question${f.resources.applicationQuestions.length === 1 ? "" : "s"}.` : ""}
                </p>
                <button type="button" className="btn btn-primary btn-block mt-4" onClick={onApply}>
                  <SparklesIcon className="h-4 w-4" /> Apply now
                </button>
              </>
            ) : (
              <p className="flex items-start gap-2 text-[12.5px] leading-relaxed text-ink-soft">
                <ShieldIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-faint" />
                {viewer.applyBlockedReason}
              </p>
            )}
          </>
        )}
        <div className="mt-4">
          <DeadlineHint date={f.timeline.applicationDeadline} zone={f.overview.timezone} status={campaign.status} />
        </div>
      </div>
    </div>
  );
}

function ApplyModal({ open, campaign, onClose, onDone }: {
  open: boolean;
  campaign: CampaignView;
  onClose: () => void;
  onDone: () => void;
}) {
  const questions = campaign.fields.resources.applicationQuestions;
  const agencies = campaign.viewer.applyAgencies;
  const needsFee = !campaign.viewer.sameBrand;
  const [draft, setDraft] = useState<Omit<ApplicationInput, "agencyId">>({
    message: "",
    proposedFee: null,
    feeNegotiable: false,
    availableFrom: "",
    contentIdea: "",
    links: [""],
    answers: [],
    agreed: false,
  });
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const agency = agencies[0] ?? null;
  const input: ApplicationInput = { ...draft, agencyId: agency?.id ?? "", links: draft.links.filter((link) => link.trim()) };
  const issues = applicationIssues({ ...draft, agencyId: "", links: draft.links }, questions, { needsFee, endDate: campaign.fields.timeline.endDate });
  const patch = (next: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...next }));
  const err = (key: string) => (tried && issues[key] ? <span className="mt-1 block text-[11.5px] text-danger">{issues[key]}</span> : null);
  const fee = campaign.fields.budget;
  const { currency } = campaign.fields.overview;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setTried(true);
    const first = Object.values(issues)[0];
    if (first) {
      toast.error(first);
      return;
    }
    setSending(true);
    const response = await fetch(`/api/campaigns/${campaign.id}/applications`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    setSending(false);
    if (!response.ok) {
      toast.error(await readError(response, "Could not send the application."));
      return;
    }
    toast.success("Application sent. The Campaign Leads were notified in chat.");
    setTried(false);
    onDone();
  }

  return (
    <Modal open={open} onClose={() => (sending ? undefined : onClose())} title={`Apply to ${campaign.fields.overview.name}`} description={`${campaign.brand.name} sees this with your full profile.`} icon={<SparklesIcon className="h-[18px] w-[18px]" />} size="lg">
      <form onSubmit={submit} noValidate className="grid gap-4">
        {agency ? (
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-cream/70 px-4 py-3">
            <BrandLogo brand={agency} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">Applying for agency</p>
              <p className="truncate text-[13.5px] font-semibold text-ink">{agency.name}</p>
            </div>
            <span className="text-[11.5px] text-ink-faint">{campaign.lockedAgency ? "Partner agency" : "First agency in locks the spot"}</span>
          </div>
        ) : null}

        <label className="block">
          <span className="field-label">
            <span>Why you are a good fit <span className="text-danger">*</span></span>
            <span className="field-optional">{draft.message.trim().length}/{APPLY_LIMITS.message}</span>
          </span>
          <textarea className="field min-h-[110px] resize-y" maxLength={APPLY_LIMITS.message} value={draft.message} onChange={(event) => patch({ message: event.target.value })} placeholder="Your audience, past results with similar brands, why this campaign…" aria-invalid={Boolean(tried && issues.message)} />
          {err("message")}
        </label>

        {needsFee ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="field-label"><span>Your fee <span className="text-danger">*</span></span></span>
              <MoneyInput
                currency={currency}
                value={draft.proposedFee}
                disabled={draft.feeNegotiable && draft.proposedFee === null}
                onChange={(proposedFee) => patch({ proposedFee })}
                placeholder={fee.feeMin || fee.feeMax ? `${formatMoney(fee.feeMin, currency)} – ${formatMoney(fee.feeMax, currency)}` : `e.g. ${formatAmount(exampleAmount(750, currency), currency)}`}
                invalid={Boolean(tried && issues.proposedFee)}
              />
              <span className="mt-2 flex items-center gap-2 text-[12.5px] text-ink-soft">
                <input type="checkbox" className="h-4 w-4 accent-[var(--color-sage)]" checked={draft.feeNegotiable} onChange={(event) => patch({ feeNegotiable: event.target.checked })} id="fee-open" />
                <label htmlFor="fee-open">Open to discuss</label>
              </span>
              {err("proposedFee")}
            </label>
            <label className="block">
              <span className="field-label"><span>Available from</span><span className="field-optional">optional</span></span>
              <input className="field" type="date" value={draft.availableFrom} max={campaign.fields.timeline.endDate || undefined} onChange={(event) => patch({ availableFrom: event.target.value })} aria-invalid={Boolean(tried && issues.availableFrom)} />
              {err("availableFrom")}
            </label>
          </div>
        ) : null}

        <label className="block">
          <span className="field-label">
            <span>Content idea</span>
            <span className="field-optional">optional · {draft.contentIdea.trim().length}/{APPLY_LIMITS.idea}</span>
          </span>
          <textarea className="field min-h-[80px] resize-y" maxLength={APPLY_LIMITS.idea} value={draft.contentIdea} onChange={(event) => patch({ contentIdea: event.target.value })} placeholder="A hook, format or angle you would use for this brief." />
          {err("contentIdea")}
        </label>

        <div>
          <span className="field-label"><span>Work samples</span><span className="field-optional">optional · up to {APPLY_LIMITS.links}</span></span>
          <div className="grid gap-2">
            {draft.links.map((link, index) => (
              <div key={index}>
                <div className="flex gap-2">
                  <input className="field" type="url" inputMode="url" value={link} placeholder="https://tiktok.com/@you/video/…" onChange={(event) => patch({ links: draft.links.map((item, i) => (i === index ? event.target.value : item)) })} aria-invalid={Boolean(tried && issues[`link.${index}`])} />
                  {draft.links.length > 1 ? (
                    <button type="button" className="icon-button shrink-0" aria-label="Remove link" onClick={() => patch({ links: draft.links.filter((_, i) => i !== index) })}>
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
                {err(`link.${index}`)}
              </div>
            ))}
          </div>
          {draft.links.length < APPLY_LIMITS.links ? (
            <button type="button" className="mt-2 text-[12px] font-medium text-sage-dark hover:underline" onClick={() => patch({ links: [...draft.links, ""] })}>
              + Add another link
            </button>
          ) : null}
        </div>

        {questions.map((question, i) => (
          <label key={question} className="block">
            <span className="field-label">
              <span>{question} <span className="text-danger">*</span></span>
              <span className="field-optional">{(draft.answers[i] ?? "").trim().length}/{APPLY_LIMITS.answer}</span>
            </span>
            <textarea className="field min-h-[80px] resize-y" maxLength={APPLY_LIMITS.answer} value={draft.answers[i] ?? ""} onChange={(event) => patch({ answers: Object.assign([...draft.answers], { [i]: event.target.value }) })} aria-invalid={Boolean(tried && issues[`answer.${i}`])} />
            {err(`answer.${i}`)}
          </label>
        ))}

        <label className="flex items-start gap-2.5 rounded-2xl border border-line bg-cream/60 px-4 py-3 text-[12.5px] leading-relaxed text-ink-soft">
          <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-sage)]" checked={draft.agreed} onChange={(event) => patch({ agreed: event.target.checked })} />
          <span>
            I read the brief and can deliver within the timeline ({formatDate(campaign.fields.timeline.startDate)} – {formatDate(campaign.fields.timeline.endDate)}).
            {err("agreed")}
          </span>
        </label>

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={sending}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={sending}>{sending ? "Sending…" : "Send application"}</button>
        </div>
      </form>
    </Modal>
  );
}
