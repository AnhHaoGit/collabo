"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BuildingIcon,
  CampaignsIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  ShieldIcon,
  SparklesIcon,
  UsersIcon,
} from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import { EmptyState, PageShell } from "@/components/ui";
import { BrandLogo, Modal, readError } from "@/components/campaigns/controls";
import { CampaignPlace } from "@/components/campaigns/money";
import {
  AudienceSection,
  BudgetSection,
  ContentSection,
  GoalsSection,
  OverviewSection,
  ProductsSection,
  RequirementsSection,
  ResourcesSection,
  TimelineSection,
  type SectionProps,
  type TeamMember,
} from "@/components/campaigns/form/sections";
import {
  OBJECTIVES,
  SECTION_KEYS,
  SECTION_META,
  createEmptyCampaign,
  formatDate,
  labelOf,
  sectionIssues,
  type CampaignFields,
  type CampaignStatus,
  type CampaignView,
  type SectionKey,
} from "@/lib/campaign-types";
import { budgetLabel } from "@/lib/money";
import { DEFAULT_ZONE } from "@/lib/zone";

type SetupBrand = { id: string; name: string; logoUrl: string; industries: string[]; team: TeamMember[] };

type SectionComponent = (props: SectionProps<SectionKey>) => React.ReactNode;

const SECTIONS: Record<SectionKey, SectionComponent> = {
  overview: OverviewSection as SectionComponent,
  products: ProductsSection as SectionComponent,
  goals: GoalsSection as SectionComponent,
  audience: AudienceSection as SectionComponent,
  requirements: RequirementsSection as SectionComponent,
  content: ContentSection as SectionComponent,
  budget: BudgetSection as SectionComponent,
  timeline: TimelineSection as SectionComponent,
  resources: ResourcesSection as SectionComponent,
};

export function CampaignForm({ campaignId }: { campaignId?: string }) {
  const router = useRouter();
  const { t } = usePreferences();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [brands, setBrands] = useState<SetupBrand[]>([]);
  const [brandId, setBrandId] = useState("");
  const [fields, setFields] = useState<CampaignFields>(() => createEmptyCampaign());
  const [status, setStatus] = useState<CampaignStatus>("draft");
  const [currencyLocked, setCurrencyLocked] = useState(false);
  const [savedId, setSavedId] = useState(campaignId ?? "");
  const [active, setActive] = useState<SectionKey>("overview");
  const [visited, setVisited] = useState<Set<SectionKey>>(() => new Set());
  const [showAll, setShowAll] = useState(false);
  const [saving, setSaving] = useState<"draft" | "publish" | null>(null);
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);

  const isEdit = Boolean(campaignId);
  const isDraft = status === "draft";

  /* Load the member's brands and, when editing, the campaign. */
  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const setupResponse = await fetch("/api/campaigns/setup", { cache: "no-store" });
        if (!setupResponse.ok) throw new Error(await readError(setupResponse, t.toast.loadFailed));
        const setup = (await setupResponse.json()) as { brands: SetupBrand[]; me: string; timezone: string };
        if (cancelled) return;
        setBrands(setup.brands);

        if (campaignId) {
          const response = await fetch(`/api/campaigns/${campaignId}`, { cache: "no-store" });
          if (!response.ok) throw new Error(await readError(response, t.toast.loadFailed));
          const data = (await response.json()) as { campaign: CampaignView };
          if (cancelled) return;
          if (!data.campaign.viewer.canEdit) throw new Error("Only Campaign Leads can edit this campaign.");
          setFields(data.campaign.fields);
          setBrandId(data.campaign.brand.id);
          setStatus(data.campaign.status);
          setCurrencyLocked(data.campaign.viewer.currencyLocked);
          setVisited(new Set(SECTION_KEYS));
        } else if (setup.brands.length) {
          const first = setup.brands[0];
          setBrandId(first.id);
          setFields((current) => ({
            ...current,
            overview: { ...current.overview, industries: first.industries.slice(0, 3), ...(setup.timezone && setup.timezone !== DEFAULT_ZONE ? { timezone: setup.timezone, currency: "USD" } : {}) },
            resources: { ...current.resources, contactUserId: setup.me },
          }));
        }
        setLoading(false);
      } catch (cause) {
        if (cancelled) return;
        setError(cause instanceof Error ? cause.message : t.toast.loadFailed);
        setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [campaignId, t.toast.loadFailed]);

  /* Warn before leaving with unsaved changes. */
  useEffect(() => {
    if (!dirty) return;
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  const issues = useMemo(() => sectionIssues(fields), [fields]);
  /* A step only counts as done once the member has opened it: some steps
     (like Files & contact) are valid from their defaults alone. */
  const isDone = (key: SectionKey) =>
    !Object.keys(issues[key]).length && (visited.has(key) || key === active);
  const doneKeys = SECTION_KEYS.filter(isDone);
  const progress = Math.round((doneKeys.length / SECTION_KEYS.length) * 100);
  const brand = brands.find((item) => item.id === brandId) ?? null;
  const team = brand?.team ?? [];

  function update<K extends SectionKey>(key: K, patch: Partial<CampaignFields[K]>) {
    setFields((current) => ({ ...current, [key]: { ...current[key], ...patch } }));
    setDirty(true);
  }

  function goTo(key: SectionKey) {
    setVisited((current) => new Set(current).add(active));
    setActive(key);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const index = SECTION_KEYS.indexOf(active);

  const save = useCallback(
    async (publish: boolean) => {
      if (saving) return false;
      if (!fields.overview.name.trim()) {
        toast.error("Give the campaign a name before saving.");
        setActive("overview");
        setShowAll(true);
        return false;
      }

      setSaving(publish ? "publish" : "draft");
      try {
        const response = savedId
          ? await fetch(`/api/campaigns/${savedId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ fields, publish }),
            })
          : await fetch("/api/campaigns", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ brandId, fields, publish }),
            });

        if (!response.ok) {
          toast.error(await readError(response, t.toast.saveFailed));
          setSaving(null);
          return false;
        }

        const data = (await response.json()) as { id?: string; campaign?: CampaignView };
        const id = data.id ?? data.campaign?.id ?? savedId;
        setSavedId(id);
        setDirty(false);
        setSavedAt(new Date());
        if (publish) setStatus("recruiting");
        if (!savedId && !publish) {
          /* Keep editing the same draft from now on. */
          router.replace(`/app/campaigns/${id}/edit`);
        }
        setSaving(null);
        return true;
      } catch {
        toast.error(t.toast.saveFailed);
        setSaving(null);
        return false;
      }
    },
    [saving, fields, savedId, brandId, router, t.toast.saveFailed],
  );

  async function saveDraft() {
    if (await save(false)) toast.success(isDraft ? "Draft saved. Only your brand can see it." : "Changes saved.");
  }

  function requestPublish() {
    const firstBroken = SECTION_KEYS.find((key) => Object.keys(issues[key]).length);
    const firstUnseen = SECTION_KEYS.find((key) => !visited.has(key) && key !== active);
    if (!firstBroken && firstUnseen) {
      goTo(firstUnseen);
      toast.info(`Check “${SECTION_META[firstUnseen].title}” before you publish.`);
      return;
    }
    if (firstBroken) {
      setShowAll(true);
      setActive(firstBroken);
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      toast.error(`Finish “${SECTION_META[firstBroken].title}” first. Required fields are marked in red.`);
      return;
    }
    if (!isDraft) {
      void save(false).then((ok) => {
        if (ok) toast.success("Changes saved.");
      });
      return;
    }
    setConfirmOpen(true);
  }

  async function publish() {
    const ok = await save(true);
    setConfirmOpen(false);
    if (ok) {
      toast.success("Campaign published.");
      setSuccessOpen(true);
    }
  }

  /* Ctrl/Cmd + S saves. */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (!loading && !error) void saveDraft();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (loading) {
    return (
      <PageShell>
        <div className="h-24 animate-pulse rounded-panel bg-white/50" />
        <div className="mt-5 grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div className="h-96 animate-pulse rounded-panel bg-white/50" />
          <div className="h-[32rem] animate-pulse rounded-panel bg-white/50" />
        </div>
      </PageShell>
    );
  }

  if (error) {
    return (
      <PageShell>
        <p role="alert" className="alert alert-error">{error}</p>
        <Link href="/app/campaigns" className="btn btn-secondary mt-4">Back to campaigns</Link>
      </PageShell>
    );
  }

  if (!brands.length) {
    return (
      <PageShell>
        <EmptyState
          icon={<BuildingIcon className="h-[18px] w-[18px]" />}
          title="Create a brand profile first"
          description="Every campaign belongs to a brand. Create your brand profile, or ask a brand admin to add you to theirs."
        />
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/app/companies/new" className="btn btn-primary">Create brand profile</Link>
          <Link href="/app/campaigns" className="btn btn-secondary">Back to campaigns</Link>
        </div>
      </PageShell>
    );
  }

  const Section = SECTIONS[active];
  const showErrors = showAll || visited.has(active);
  const remaining = SECTION_KEYS.length - doneKeys.length;

  return (
    <PageShell>
      <div ref={topRef} className="scroll-mt-6" />
      <Link href={savedId && !isDraft ? `/app/campaigns/${savedId}` : "/app/campaigns"} className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark">
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        {savedId && !isDraft ? "Back to campaign" : "All campaigns"}
      </Link>

      <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">{isEdit ? (isDraft ? "Draft campaign" : "Edit campaign") : "New campaign"}</p>
          <h1 className="mt-2 truncate text-[1.8rem] font-light leading-tight tracking-[-0.03em] text-ink sm:text-[2.1rem]">
            {fields.overview.name || "Untitled campaign"}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[12.5px] text-ink-faint">
            <ClockIcon className="h-3.5 w-3.5" />
            {saving ? "Saving…" : dirty ? "Unsaved changes" : savedAt ? `Saved at ${savedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : isEdit ? "All changes saved" : "Not saved yet"}
            <span className="hidden sm:inline">· Ctrl/⌘ + S to save</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" onClick={saveDraft} disabled={Boolean(saving)}>
            {saving === "draft" ? "Saving…" : isDraft ? "Save draft" : "Save changes"}
          </button>
          {isDraft ? (
            <button type="button" className="btn btn-primary" onClick={requestPublish} disabled={Boolean(saving)}>
              <SparklesIcon className="h-4 w-4" />
              Publish
            </button>
          ) : null}
        </div>
      </header>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[264px_minmax(0,1fr)]">
        <aside className="card min-w-0 p-4 lg:sticky lg:top-6">
          <BrandPicker brand={brand} brands={brands} locked={Boolean(savedId)} onChange={(id) => {
            const next = brands.find((item) => item.id === id);
            setBrandId(id);
            if (next && !next.team.some((person) => person.id === fields.resources.contactUserId)) {
              update("resources", { contactUserId: next.team[0]?.id ?? "" });
            }
          }} />

          <div className="mt-4">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-ink">{progress}% complete</span>
              <span className="text-ink-faint">{doneKeys.length}/{SECTION_KEYS.length}</span>
            </div>
            <div className="progress mt-2" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Campaign completion">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>

          <nav aria-label="Campaign sections" className="relative -mx-1 mt-4 flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
            {SECTION_KEYS.map((key, position) => {
              const done = isDone(key);
              const current = key === active;
              const flagged = Object.keys(issues[key]).length > 0 && (showAll || visited.has(key));
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => goTo(key)}
                  aria-current={current ? "step" : undefined}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] transition-colors ${current ? "bg-mist font-medium text-sage-dark" : "text-ink-soft hover:bg-mist/60"}`}
                >
                  <span className="step-dot" data-done={done} aria-hidden>
                    {done ? <CheckIcon className="h-3 w-3" /> : <span className="text-[10px]">{position + 1}</span>}
                  </span>
                  <span className="whitespace-nowrap lg:hidden">{SECTION_META[key].short}</span>
                  <span className="hidden flex-1 truncate lg:inline">{SECTION_META[key].title}</span>
                  {flagged ? <span className="hidden h-1.5 w-1.5 rounded-full bg-danger lg:inline-block" aria-label="Needs attention" /> : null}
                  <span className="sr-only">{done ? "(complete)" : "(required fields missing)"}</span>
                </button>
              );
            })}
          </nav>

          <p className="mt-4 hidden rounded-xl bg-cream px-3 py-2.5 text-[11.5px] leading-relaxed text-ink-faint lg:block">
            <span className="text-danger">*</span> marks required fields. A green tick means the section is ready. Drafts stay private to your brand.
          </p>
        </aside>

        <section className="@container card min-w-0 p-5 sm:p-7" aria-labelledby="section-title">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-3 border-b border-line pb-5">
            <div>
              <p className="meta-label">Step {index + 1} of {SECTION_KEYS.length}</p>
              <h2 id="section-title" className="mt-1 text-[1.3rem] font-medium tracking-[-0.01em] text-ink">{SECTION_META[active].title}</h2>
              <p className="mt-1 text-[13px] text-ink-soft">{SECTION_META[active].description}</p>
            </div>
            {doneKeys.includes(active) ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ecfdf5] px-2.5 py-1 text-[11.5px] font-semibold text-[#047857]">
                <CheckCircleIcon className="h-3.5 w-3.5" /> Ready
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cream px-2.5 py-1 text-[11.5px] font-medium text-ink-faint">
                {Object.keys(issues[active]).length} required left
              </span>
            )}
          </div>

          <CampaignPlace currency={fields.overview.currency} zone={fields.overview.timezone}>
            <Section value={fields[active]} set={(patch) => update(active, patch)} issues={issues[active]} show={showErrors} team={team} currencyLocked={currencyLocked} />
          </CampaignPlace>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <button type="button" className="btn btn-secondary" disabled={index === 0} onClick={() => goTo(SECTION_KEYS[index - 1])}>
              <ArrowLeftIcon className="h-4 w-4" /> Back
            </button>
            {index < SECTION_KEYS.length - 1 ? (
              <button type="button" className="btn btn-primary" onClick={() => goTo(SECTION_KEYS[index + 1])}>
                Next: {SECTION_META[SECTION_KEYS[index + 1]].short} <ArrowRightIcon className="h-4 w-4" />
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={requestPublish} disabled={Boolean(saving)}>
                {isDraft ? (remaining ? `Review ${remaining} section${remaining === 1 ? "" : "s"}` : "Publish campaign") : "Save changes"}
                <ArrowRightIcon className="h-4 w-4" />
              </button>
            )}
          </div>
        </section>
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => (saving ? undefined : setConfirmOpen(false))}
        icon={<SparklesIcon className="h-[18px] w-[18px]" />}
        title="Publish this campaign?"
        description={fields.resources.visibility === "public"
          ? "It will show in Campaign search. KOL / KOC and agencies can read it and apply."
          : "Only people in your brand will see it. It stays out of search."}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirmOpen(false)} disabled={Boolean(saving)}>Keep editing</button>
            <button type="button" className="btn btn-primary" onClick={publish} disabled={Boolean(saving)}>
              {saving === "publish" ? "Publishing…" : "Publish now"}
            </button>
          </>
        }
      >
        <dl className="grid gap-2 rounded-2xl border border-line bg-cream/60 p-4 text-[13px]">
          <SummaryRow label="Brand" value={brand?.name ?? "—"} />
          <SummaryRow label="Objective" value={labelOf(OBJECTIVES, fields.overview.objective)} />
          <SummaryRow label="Dates" value={`${formatDate(fields.timeline.startDate)} – ${formatDate(fields.timeline.endDate)}${fields.timeline.estimated ? " (estimated)" : ""}`} />
          <SummaryRow label="Budget shown" value={budgetLabel(fields.budget.total, fields.budget.visibility, fields.overview.currency)} />
          <SummaryRow label="Applications" value={fields.resources.acceptingApplications ? (fields.timeline.applicationDeadline ? `Open until ${formatDate(fields.timeline.applicationDeadline)}` : "Open") : "Closed"} />
        </dl>
        <p className="mt-3 flex items-start gap-2 text-[12px] text-ink-faint">
          <ShieldIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Budget split, payment terms, internal notes and member-only files stay hidden from people outside the campaign.
        </p>
      </Modal>

      <Modal
        open={successOpen}
        onClose={() => router.push(`/app/campaigns/${savedId}`)}
        icon={<CheckCircleIcon className="h-[18px] w-[18px]" />}
        title="Your campaign is live"
        description="You are its Campaign Lead. Invite your brand team now, then review applications as they come in."
        footer={
          <>
            <Link href="/app/campaigns" className="btn btn-secondary">All campaigns</Link>
            <Link href={`/app/campaigns/${savedId}/members`} className="btn btn-secondary">
              <UsersIcon className="h-4 w-4" /> Invite team
            </Link>
            <Link href={`/app/campaigns/${savedId}`} className="btn btn-primary">
              <CampaignsIcon className="h-4 w-4" /> View campaign
            </Link>
          </>
        }
      />
    </PageShell>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-faint">{label}</dt>
      <dd className="text-right font-medium text-ink">{value || "—"}</dd>
    </div>
  );
}

/** The brand that owns the campaign. Fixed after the first save. */
function BrandPicker({ brand, brands, locked, onChange }: {
  brand: SetupBrand | null;
  brands: SetupBrand[];
  locked: boolean;
  onChange: (id: string) => void;
}) {
  if (locked || brands.length === 1) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-cream/60 p-2.5">
        {brand ? <BrandLogo brand={brand} size="sm" /> : null}
        <div className="min-w-0">
          <p className="text-[10.5px] uppercase tracking-[0.12em] text-ink-faint">Brand</p>
          <p className="truncate text-[13px] font-semibold text-ink">{brand?.name ?? "—"}</p>
        </div>
      </div>
    );
  }

  return (
    <label className="block">
      <span className="field-label">Campaign for brand <span className="text-danger">*</span></span>
      <select className="field" value={brand?.id ?? ""} onChange={(event) => onChange(event.target.value)}>
        {brands.map((item) => (
          <option key={item.id} value={item.id}>{item.name}</option>
        ))}
      </select>
      <span className="field-hint block">You are in {brands.length} brands. This cannot change after saving.</span>
    </label>
  );
}
