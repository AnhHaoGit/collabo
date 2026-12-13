"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { useSession } from "next-auth/react";
import { ContactHidden } from "@/components/billing/shared";
import { Avatar } from "@/components/avatar";
import { FavouriteButton } from "@/components/favourite-button";
import { MessageButton } from "@/components/message-button";
import { SocialStatsTab } from "@/components/profile/social-stats";
import { BookButton } from "@/components/campaigns/book-button";
import { Chips } from "@/components/form/chip-select";
import { SectionCard } from "@/components/form/fields";
import { Gallery } from "@/components/gallery";
import {
  PlatformIcon,
  PlatformLink,
  linkHandle,
} from "@/components/platform-icon";
import { Tabs } from "@/components/tabs";
import {
  CampaignsIcon,
  ArrowLeftIcon,
  ArrowUpRightIcon,
  BriefcaseIcon,
  BuildingIcon,
  CameraIcon,
  ChartIcon,
  ClockIcon,
  GlobeIcon,
  LinkIcon,
  MailIcon,
  MapPinIcon,
  PencilIcon,
  PhoneIcon,
  PlusIcon,
  ShieldIcon,
  SparklesIcon,
  TrashIcon,
  UserIcon,
  UsersIcon,
} from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import {
  DetailTile,
  InfoList,
  InfoRow,
  MetaEmpty,
  PageShell,
  StatTile,
} from "@/components/ui";
import type { CompanyView } from "@/lib/company-types";
import type { SearchKind } from "@/lib/search-types";
import {
  countryByCode,
  type ProfileUser,
  type SocialStat,
  timezoneLabel,
  timezoneShort,
} from "@/lib/profile";

type ProfileState = {
  loading: boolean;
  error: string | null;
  profile: ProfileUser | null;
  companies: CompanyView[];
  agencies: { id: string; name: string }[];
  /** They have an email or phone, but it is not open to this viewer yet. */
  contactHidden?: boolean;
};

function compact(value: number | null) {
  if (value === null) {
    return "—";
  }

  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function monthYear(value: string) {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("en", {
    month: "short",
    year: "numeric",
  }).format(date);
}

function dayMonth(value: string) {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function pick(map: Record<string, string>, key: string, fallback: string) {
  return map[key] ?? fallback;
}

export function ProfileView({
  userId,
  backHref,
  backLabel,
  favouriteKind,
  embedded = false,
}: {
  /** When set, the page shows another member's public profile. */
  userId?: string;
  backHref?: string;
  backLabel?: string;
  /** Shows a favourite button for this search kind on public profiles. */
  favouriteKind?: SearchKind;
  /** Rendered inside another page (application review): no page frame. */
  embedded?: boolean;
} = {}) {
  const Shell = embedded ? EmbeddedShell : PageShell;
  const { t } = usePreferences();
  const { data: session } = useSession();
  const copy = t.profile;
  const isPublic = Boolean(userId);
  const [state, setState] = useState<ProfileState>({
    loading: true,
    error: null,
    profile: null,
    companies: [],
    agencies: [],
  });
  const [busyCompany, setBusyCompany] = useState<string | null>(null);
  const [tab, setTab] = useState("overview");

  const load = useCallback(async () => {
    try {
      const response = await fetch(
        userId ? `/api/profiles/${userId}` : "/api/profile",
        { cache: "no-store" },
      );
      const data = (await response.json().catch(() => ({}))) as {
        profile?: ProfileUser;
        companies?: CompanyView[];
        agencies?: { id: string; name: string }[];
        contactHidden?: boolean;
        error?: string;
      };

      if (!response.ok || !data.profile) {
        setState({
          loading: false,
          error: data.error ?? t.toast.loadFailed,
          profile: null,
          companies: [],
          agencies: [],
        });
        return;
      }

      setState({
        loading: false,
        error: null,
        profile: data.profile,
        companies: data.companies ?? [],
        agencies: data.agencies ?? [],
        contactHidden: data.contactHidden,
      });
    } catch {
      setState({
        loading: false,
        error: t.toast.loadFailed,
        profile: null,
        companies: [],
        agencies: [],
      });
    }
  }, [userId, t.toast.loadFailed]);

  useEffect(() => {
    void load();
  }, [load]);

  async function deleteCompany(company: CompanyView) {
    if (
      !window.confirm(
        `Delete the ${company.name} profile? This removes the company page and its team list.${company.kind === "brand" ? " Its open campaigns will be cancelled and the team will leave them." : " Its team will leave the campaigns they joined for it."}`,
      )
    ) {
      return;
    }

    setBusyCompany(company.id);

    try {
      const response = await fetch(`/api/companies/${company.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(data.error ?? t.toast.saveFailed);
        return;
      }

      setState((prev) => ({
        ...prev,
        companies: prev.companies.filter((item) => item.id !== company.id),
      }));
      toast.success(t.toast.companyDeleted);
    } catch {
      toast.error(t.toast.saveFailed);
    } finally {
      setBusyCompany(null);
    }
  }

  const agencyName = useMemo(() => {
    if (!state.profile?.kol) {
      return "";
    }

    return (
      state.agencies.find((item) => item.id === state.profile?.kol?.agencyId)
        ?.name ?? ""
    );
  }, [state.profile, state.agencies]);

  if (state.loading) {
    return (
      <Shell>
        <div className="h-72 animate-pulse rounded-panel bg-white/50" />
      </Shell>
    );
  }

  if (!state.profile) {
    return (
      <Shell>
        <p role="alert" className="alert alert-error">
          {state.error ?? t.toast.loadFailed}
        </p>
        <button type="button" className="btn btn-secondary mt-4" onClick={load}>
          Try again
        </button>
      </Shell>
    );
  }

  const profile = state.profile;
  const isKol = profile.role === "kol";
  const isStaff = profile.role === "brand" || profile.role === "agency";
  /* Brand members belong to one brand at a time. */
  const canCreateCompany =
    isStaff && !(profile.role === "brand" && state.companies.some((company) => company.kind === "brand"));
  const kol = profile.kol;
  const coverUrl = kol?.coverUrl || profile.staff?.coverUrl || "";
  const staff = profile.staff;
  const bio = profile.bio || (isKol ? copy.bioFallbackKol : copy.bioFallbackStaff);
  const country = countryByCode(profile.phoneCountry);
  const statusLabel =
    profile.status === "inactive" ? copy.status.inactive : copy.status.active;
  const totalFollowers =
    kol?.platforms.reduce((sum, item) => sum + (item.followers ?? 0), 0) ?? 0;
  const companyProfileLabel =
    profile.role === "agency" ? "Create agency profile" : "Create brand profile";

  const tabs = isKol
    ? [
        { id: "overview", label: "Overview" },
        { id: "statistics", label: "Statistics" },
        { id: "creator", label: "Creator details" },
        { id: "portfolio", label: "Portfolio", count: kol?.featured.length ?? 0 },
      ]
    : [
        { id: "overview", label: "Overview" },
        { id: "career", label: "Career" },
        { id: "companies", label: "Companies", count: state.companies.length },
      ];

  const activeTab = tabs.some((item) => item.id === tab) ? tab : "overview";

  return (
    <Shell>
      {backHref ? (
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          {backLabel ?? "Back"}
        </Link>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="eyebrow">{isPublic ? "Public profile" : copy.eyebrow}</p>
        <p className="inline-flex items-center gap-1.5 text-[11.5px] text-ink-faint">
          <UserIcon className="h-3.5 w-3.5" />
          {copy.joined} {monthYear(profile.createdAt)}
        </p>
      </div>

      {/* Hero. The name sits below the cover so nothing overlaps the photo. */}
      <section className="mt-4 overflow-hidden rounded-panel border border-line bg-white shadow-soft">
        <div className="relative h-32 w-full sm:h-44">
          {coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverUrl}
              alt=""
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="panel-deep h-full w-full">
              <div aria-hidden className="relative h-full">
                <div className="absolute -right-10 -top-16 h-52 w-52 rounded-full border border-cream/15" />
                <div className="absolute -bottom-24 left-1/4 h-56 w-56 rounded-full bg-moss/15 blur-3xl" />
              </div>
            </div>
          )}
        </div>

        <div className="px-5 pb-6 sm:px-8 sm:pb-7">
          <div className="relative z-10 -mt-12 w-fit sm:-mt-14">
            <Avatar
              src={profile.avatarUrl}
              name={profile.username}
              size="xl"
              className="h-24 w-24 ring-4 ring-white"
            />
          </div>

          <div className="mt-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h1 className="break-words text-[1.7rem] font-light leading-[1.15] tracking-[-0.03em] text-ink sm:text-[2.05rem]">
                  {profile.username}
                </h1>
                <span
                  className="status-pill"
                  data-state={profile.status === "inactive" ? "off" : "on"}
                >
                  {statusLabel}
                </span>
              </div>
              <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-ink-soft">
                {profile.headline || bio}
              </p>
            </div>

            {!isPublic ? (
              <div className="flex flex-wrap items-center gap-2">
                <Link href="/app/profile/edit" className="btn btn-primary btn-sm">
                  <PencilIcon className="h-3.5 w-3.5" />
                  {copy.edit}
                </Link>
                {canCreateCompany ? (
                  <Link
                    href="/app/companies/new"
                    className="btn btn-secondary btn-sm"
                  >
                    <PlusIcon className="h-3.5 w-3.5" />
                    {companyProfileLabel}
                  </Link>
                ) : null}
                {profile.role === "brand" ? (
                  <Link
                    href="/app/campaigns/new"
                    className="btn btn-secondary btn-sm"
                  >
                    <CampaignsIcon className="h-3.5 w-3.5" />
                    New campaign
                  </Link>
                ) : null}
              </div>
            ) : session?.user?.id !== profile.id ? (
              <div className="flex flex-wrap items-center gap-2">
                {/* Brand people book creators (and agency members) for their campaigns. */}
                {session?.user?.role === "brand" && (isKol || profile.role === "agency") ? (
                  <BookButton userId={profile.id} username={profile.username} label={isKol ? "Book now" : "Invite to campaign"} />
                ) : null}
                <MessageButton userId={profile.id} name={profile.username} />
                {favouriteKind ? <FavouriteButton kind={favouriteKind} targetId={profile.id} /> : null}
              </div>
            ) : null}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {profile.location ? (
              <MetaPill icon={<MapPinIcon className="h-3.5 w-3.5" />}>
                {profile.location}
              </MetaPill>
            ) : null}
            <MetaPill icon={<ClockIcon className="h-3.5 w-3.5" />}>
              {timezoneLabel(profile.timezone)}
            </MetaPill>
            {kol?.languages.length ? (
              <MetaPill icon={<GlobeIcon className="h-3.5 w-3.5" />}>
                {kol.languages.slice(0, 4).join(" · ")}
              </MetaPill>
            ) : null}
            {agencyName ? (
              <MetaPill icon={<BuildingIcon className="h-3.5 w-3.5" />}>
                {agencyName}
              </MetaPill>
            ) : null}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {isKol ? (
              <>
                <StatTile
                  icon={<UsersIcon className="h-[18px] w-[18px]" />}
                  label={copy.stats.followers}
                  value={totalFollowers ? compact(totalFollowers) : "—"}
                />
                <StatTile
                  icon={<ChartIcon className="h-[18px] w-[18px]" />}
                  label={copy.stats.platforms}
                  value={String(kol?.platforms.length ?? 0)}
                />
                <StatTile
                  icon={<SparklesIcon className="h-[18px] w-[18px]" />}
                  label={copy.stats.niches}
                  value={String(kol?.niches.length ?? 0)}
                />
                <StatTile
                  icon={<CameraIcon className="h-[18px] w-[18px]" />}
                  label={copy.stats.contributions}
                  value={String(kol?.featured.length ?? 0)}
                />
              </>
            ) : (
              <>
                <StatTile
                  icon={<BuildingIcon className="h-[18px] w-[18px]" />}
                  label={copy.stats.companies}
                  value={String(staff?.companyIds.length ?? 0)}
                />
                <StatTile
                  icon={<BriefcaseIcon className="h-[18px] w-[18px]" />}
                  label={copy.sections.workHistory}
                  value={String(staff?.workHistory.length ?? 0)}
                />
                <StatTile
                  icon={<UserIcon className="h-[18px] w-[18px]" />}
                  label={copy.fields.jobTitle}
                  value={staff?.jobs.length ? staff.jobs.join(", ") : copy.notSet}
                />
                <StatTile
                  icon={<ClockIcon className="h-[18px] w-[18px]" />}
                  label={copy.fields.timezone}
                  value={timezoneShort(profile.timezone)}
                />
              </>
            )}
          </div>
        </div>
      </section>

      <div className="mt-5">
        <Tabs items={tabs} active={activeTab} onChange={setTab} />
      </div>

      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          {activeTab === "overview" ? (
            <>
              <SectionCard title={copy.sections.about}>
                <p className="whitespace-pre-line text-[14px] leading-[1.7] text-ink-soft">
                  {bio}
                </p>
                {isKol && kol?.niches.length ? (
                  <div className="info-tile mt-5">
                    <span className="meta-label mb-2.5">{copy.fields.niches}</span>
                    <Chips items={kol.niches} />
                  </div>
                ) : null}
              </SectionCard>

              {isKol ? (
                <SectionCard
                  title={copy.sections.platforms}
                  action={
                    isPublic ? undefined : (
                      <Link
                        href="/app/profile/edit"
                        className="btn btn-secondary btn-sm"
                      >
                        <PencilIcon className="h-3.5 w-3.5" />
                        {copy.edit}
                      </Link>
                    )
                  }
                >
                  {kol?.platforms.length ? (
                    <ul className="grid gap-3 sm:grid-cols-2">
                      {kol.platforms.map((item) => (
                        <PlatformCard
                          key={`${item.platform}-${item.url}`}
                          item={item}
                        />
                      ))}
                    </ul>
                  ) : (
                    <Empty text={copy.empty.platforms} />
                  )}
                </SectionCard>
              ) : (
                <SectionCard
                  title={copy.sections.workHistory}
                  action={
                    isPublic ? undefined : (
                      <Link
                        href="/app/profile/edit"
                        className="btn btn-secondary btn-sm"
                      >
                        <PencilIcon className="h-3.5 w-3.5" />
                        {copy.edit}
                      </Link>
                    )
                  }
                >
                  <WorkHistory
                    items={staff?.workHistory ?? []}
                    emptyText={copy.empty.workHistory}
                    roleLabel={copy.fields.workRole}
                  />
                </SectionCard>
              )}

              {isKol ? (
                <SectionCard title={copy.sections.cv}>
                  {kol?.cvLinks.length ? (
                    <ul className="space-y-2.5">
                      {kol.cvLinks.map((url) => (
                        <li key={url}>
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="group flex items-center gap-3 rounded-2xl border border-line bg-white p-3 transition-all hover:-translate-y-0.5 hover:border-moss hover:shadow-lift"
                          >
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mist text-sage-dark">
                              <LinkIcon className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13.5px] font-semibold text-ink">
                                {hostOf(url)}
                              </span>
                              <span className="mt-0.5 block truncate text-[12px] text-ink-faint">
                                {url.replace(/^https?:\/\//, "")}
                              </span>
                            </span>
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cream text-ink-faint ring-1 ring-line transition-colors group-hover:bg-sage group-hover:text-white group-hover:ring-sage">
                              <ArrowUpRightIcon className="h-3.5 w-3.5" />
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <Empty text={copy.empty.cv} />
                  )}
                </SectionCard>
              ) : null}
            </>
          ) : null}

          {activeTab === "statistics" ? <SocialStatsTab userId={profile.id} own={!isPublic} linked={Boolean(kol?.platforms.length)} /> : null}

          {activeTab === "creator" ? (
            <>
              <SectionCard title={copy.sections.creator}>
                <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                  <DetailTile
                    icon={<UserIcon className="h-3.5 w-3.5" />}
                    label={copy.fields.gender}
                  >
                    {pick(
                      copy.gender as unknown as Record<string, string>,
                      kol?.gender ?? "hidden",
                      copy.gender.hidden,
                    )}
                  </DetailTile>
                  <DetailTile
                    icon={<BriefcaseIcon className="h-3.5 w-3.5" />}
                    label={copy.fields.paymentType}
                  >
                    {pick(
                      copy.payment as unknown as Record<string, string>,
                      kol?.paymentType ?? "negotiable",
                      copy.payment.negotiable,
                    )}
                  </DetailTile>
                  <DetailTile
                    icon={<SparklesIcon className="h-3.5 w-3.5" />}
                    label={copy.fields.availability}
                  >
                    {pick(
                      copy.availability as unknown as Record<string, string>,
                      kol?.availability ?? "open",
                      copy.availability.open,
                    )}
                  </DetailTile>
                  <DetailTile
                    icon={<ClockIcon className="h-3.5 w-3.5" />}
                    label={copy.fields.leadTime}
                  >
                    {kol?.leadTimeDays === null || kol?.leadTimeDays === undefined
                      ? copy.notSet
                      : `${kol.leadTimeDays} days`}
                  </DetailTile>
                  <DetailTile
                    icon={<GlobeIcon className="h-3.5 w-3.5" />}
                    label={copy.fields.languages}
                  >
                    {kol?.languages.length ? kol.languages.join(", ") : copy.notSet}
                  </DetailTile>
                  {agencyName ? (
                    <DetailTile
                      icon={<BuildingIcon className="h-3.5 w-3.5" />}
                      label={copy.fields.agency}
                    >
                      {agencyName}
                    </DetailTile>
                  ) : null}
                </div>

                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                  <ChipGroup
                    label={copy.fields.contentFormats}
                    items={kol?.contentFormats ?? []}
                    empty={copy.notSet}
                  />
                  <ChipGroup
                    label={copy.fields.audienceAges}
                    items={kol?.audienceAges ?? []}
                    empty={copy.empty.audience}
                  />
                  <ChipGroup
                    className="sm:col-span-2"
                    label={copy.fields.rejectedIndustries}
                    items={kol?.rejectedIndustries ?? []}
                    empty={copy.notSet}
                  />
                </div>
              </SectionCard>
            </>
          ) : null}

          {activeTab === "portfolio" ? (
            <>
              <SectionCard title={copy.sections.media}>
                <Gallery
                  items={kol?.featured ?? []}
                  emptyText={copy.empty.featured}
                />
              </SectionCard>

              <SectionCard title={copy.sections.press}>
                {kol?.press.length ? (
                  <ul className="space-y-3">
                    {kol.press.map((item) => (
                      <li
                        key={`${item.title}-${item.url}`}
                        className="flex items-start gap-3"
                      >
                        <span className="icon-chip h-8 w-8 rounded-xl">
                          <GlobeIcon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-ink">
                            {item.url ? (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noreferrer"
                                className="link"
                              >
                                {item.title || item.source || item.url}
                              </a>
                            ) : (
                              item.title
                            )}
                          </p>
                          {item.source ? (
                            <p className="mt-0.5 text-[11.5px] text-ink-faint">
                              {item.source}
                            </p>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty text={copy.empty.press} />
                )}
              </SectionCard>
            </>
          ) : null}

          {activeTab === "career" ? (
            <SectionCard title={copy.sections.workHistory}>
              <div className="mb-2.5 grid gap-2.5 sm:grid-cols-2">
                <DetailTile
                  icon={<BriefcaseIcon className="h-3.5 w-3.5" />}
                  label={copy.fields.jobTitle}
                >
                  {staff?.jobs.length ? (
                    <Chips items={staff.jobs} />
                  ) : (
                    <MetaEmpty>{copy.notSet}</MetaEmpty>
                  )}
                </DetailTile>
                <DetailTile
                  icon={<ClockIcon className="h-3.5 w-3.5" />}
                  label={copy.fields.timezone}
                >
                  {timezoneLabel(profile.timezone)}
                </DetailTile>
              </div>

              <div className="info-tile mb-6">
                <span className="meta-label mb-2.5">{copy.sections.companies}</span>
                {state.companies.length ? (
                  <ul className="flex flex-wrap gap-1.5">
                    {state.companies.map((company) => (
                      <li key={company.id}>
                        <Link
                          href={`/app/companies/${company.id}`}
                          className="tag transition-colors hover:text-sage-dark"
                        >
                          {company.name} ·{" "}
                          {company.myRole === "admin" ? "Admin" : "Member"}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <MetaEmpty>{copy.empty.companiesMember}</MetaEmpty>
                )}
                <p className="mt-2.5 text-[11.5px] leading-relaxed text-ink-faint">
                  The system adds a profile here when a brand or agency adds you
                  to its team.
                </p>
              </div>

              <WorkHistory
                items={staff?.workHistory ?? []}
                emptyText={copy.empty.workHistory}
                roleLabel={copy.fields.workRole}
              />
            </SectionCard>
          ) : null}

          {activeTab === "companies" ? (
            <SectionCard
              title={copy.sections.companies}
              action={
                isPublic || !canCreateCompany ? undefined : (
                  <Link href="/app/companies/new" className="btn btn-secondary btn-sm">
                    <PlusIcon className="h-3.5 w-3.5" />
                    {companyProfileLabel}
                  </Link>
                )
              }
            >
              {state.companies.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {state.companies.map((company) => (
                    <CompanyCard
                      key={company.id}
                      company={company}
                      busy={busyCompany === company.id}
                      onDelete={
                        isPublic ? undefined : () => void deleteCompany(company)
                      }
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-sand/70 px-5 py-8 text-center">
                  <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-mist text-sage-dark">
                    <BuildingIcon className="h-[18px] w-[18px]" />
                  </span>
                  <p className="mt-3 text-[13px] font-medium text-ink">
                    {copy.empty.companies}
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-[12px] leading-relaxed text-ink-soft">
                    {copy.hints.companiesStaff}
                  </p>
                  {isPublic ? null : (
                    <Link
                      href="/app/companies/new"
                      className="btn btn-primary btn-sm mx-auto mt-4"
                    >
                      <PlusIcon className="h-3.5 w-3.5" />
                      {companyProfileLabel}
                    </Link>
                  )}
                </div>
              )}
            </SectionCard>
          ) : null}
        </div>

        <aside className="space-y-5">
          <SectionCard title={copy.sections.contact}>
            {state.contactHidden ? <div className={profile.website || profile.linkedinUrl ? "mb-5" : ""}><ContactHidden /></div> : null}
            {profile.contactEmail || profile.phone || profile.website || profile.linkedinUrl ? (
              <InfoList>
                {profile.contactEmail ? (
                  <InfoRow
                    icon={<MailIcon className="h-4 w-4" />}
                    label={copy.fields.contactEmail}
                  >
                    <a className="transition-colors hover:text-sage" href={`mailto:${profile.contactEmail}`}>
                      {profile.contactEmail}
                    </a>
                  </InfoRow>
                ) : null}
                {profile.phone ? (
                  <InfoRow
                    icon={<PhoneIcon className="h-4 w-4" />}
                    label={copy.fields.phone}
                  >
                    <a className="transition-colors hover:text-sage" href={`tel:${profile.phone}`}>
                      {country.flag} {profile.phone}
                    </a>
                  </InfoRow>
                ) : null}
                {profile.website ? (
                  <InfoRow
                    icon={<GlobeIcon className="h-4 w-4" />}
                    label={copy.fields.website}
                  >
                    <a
                      className="transition-colors hover:text-sage"
                      href={profile.website}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {profile.website.replace(/^https?:\/\//, "")}
                    </a>
                  </InfoRow>
                ) : null}
                {profile.linkedinUrl ? (
                  <InfoRow
                    icon={<PlatformIcon platform="LinkedIn" className="h-9 w-9" />}
                    label={copy.fields.linkedin}
                  >
                    <a
                      className="transition-colors hover:text-sage"
                      href={profile.linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {linkHandle(profile.linkedinUrl)}
                    </a>
                  </InfoRow>
                ) : null}
              </InfoList>
            ) : state.contactHidden ? null : (
              <Empty text={copy.empty.contact} />
            )}
          </SectionCard>

          <SectionCard title={copy.sections.details}>
            <InfoList>
              <InfoRow
                icon={<MapPinIcon className="h-4 w-4" />}
                label={copy.fields.location}
              >
                {profile.location || copy.notSet}
              </InfoRow>
              <InfoRow
                icon={<ClockIcon className="h-4 w-4" />}
                label={copy.fields.timezone}
              >
                {timezoneLabel(profile.timezone)}
              </InfoRow>
              <InfoRow
                icon={<ShieldIcon className="h-4 w-4" />}
                label={copy.fields.status}
              >
                <span
                  className="status-pill"
                  data-state={profile.status === "inactive" ? "off" : "on"}
                >
                  {statusLabel}
                </span>
              </InfoRow>
            </InfoList>
          </SectionCard>

          {isPublic ? null : (
          <SectionCard title={copy.sections.account}>
            <InfoList>
              <InfoRow
                icon={<UserIcon className="h-4 w-4" />}
                label={copy.fields.username}
              >
                @{profile.username}
              </InfoRow>
              <InfoRow
                icon={<MailIcon className="h-4 w-4" />}
                label={copy.fields.email}
              >
                {profile.email}
              </InfoRow>
              <InfoRow
                icon={<BriefcaseIcon className="h-4 w-4" />}
                label={copy.fields.provider}
              >
                {profile.provider === "google" ? "Google" : "Email & password"}
              </InfoRow>
              <InfoRow
                icon={<ClockIcon className="h-4 w-4" />}
                label={copy.lastActive}
              >
                {profile.lastLoginAt ? dayMonth(profile.lastLoginAt) : copy.never}
              </InfoRow>
            </InfoList>
          </SectionCard>
          )}
        </aside>
      </div>
    </Shell>
  );
}

function EmbeddedShell({ children }: { children: React.ReactNode }) {
  return <div>{children}</div>;
}

function MetaPill({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-cream px-3 py-1.5 text-[12px] font-medium text-ink-soft">
      <span className="text-sage">{icon}</span>
      {children}
    </span>
  );
}

function ChipGroup({
  label,
  items,
  empty,
  className = "",
}: {
  label: string;
  items: string[];
  empty: string;
  className?: string;
}) {
  return (
    <div className={`info-tile ${className}`}>
      <span className="meta-label mb-2.5">{label}</span>
      {items.length ? <Chips items={items} /> : <MetaEmpty>{empty}</MetaEmpty>}
    </div>
  );
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function WorkHistory({
  items,
  emptyText,
  roleLabel,
}: {
  items: { company: string; role: string; startYear: string; endYear: string; isCurrent: boolean }[];
  emptyText: string;
  roleLabel: string;
}) {
  if (!items.length) {
    return <Empty text={emptyText} />;
  }

  return (
    <ol className="relative space-y-3 before:absolute before:bottom-4 before:left-[19px] before:top-4 before:w-px before:bg-line">
      {items.map((item, index) => (
        <li key={`${item.company}-${index}`} className="relative flex gap-3.5">
          <span
            className={`relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-4 ring-white ${
              item.isCurrent ? "bg-sage text-white" : "bg-mist text-sage-dark"
            }`}
          >
            <BriefcaseIcon className="h-4 w-4" />
          </span>
          <div className="info-tile flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[14px] font-semibold leading-snug text-ink">
                  {item.role || roleLabel}
                </p>
                <p className="mt-0.5 text-[12.5px] text-ink-soft">{item.company}</p>
              </div>
              <span className="tag shrink-0">
                {[item.startYear, item.isCurrent ? "Now" : item.endYear]
                  .filter(Boolean)
                  .join(" — ")}
              </span>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

function PlatformCard({ item }: { item: SocialStat }) {
  return (
    <li>
      <PlatformLink platform={item.platform} url={item.url}>
        <span className="mt-3 flex items-end justify-between gap-2 border-t border-line pt-3">
          <span>
            <span className="block text-[1.45rem] font-semibold leading-none tracking-[-0.02em] text-ink">
              {compact(item.followers)}
            </span>
            <span className="meta-label mt-1.5">Followers</span>
          </span>
          <span className="text-right text-[11.5px] leading-snug text-ink-faint">
            {item.postsPerWeek !== null ? `${item.postsPerWeek} posts / week` : null}
            {item.updatedAt ? (
              <span className="block">Updated {dayMonth(item.updatedAt)}</span>
            ) : null}
          </span>
        </span>
        {/* Only what the platform shows publicly. */}
        <span className="mt-3 grid auto-cols-fr grid-flow-col gap-1.5">
          {item.avgLikes !== null ? <MiniStat label="Likes" value={compact(item.avgLikes)} /> : null}
          {item.avgViews !== null ? <MiniStat label="Views" value={compact(item.avgViews)} /> : null}
          {item.avgComments !== null ? <MiniStat label="Comments" value={compact(item.avgComments)} /> : null}
        </span>
      </PlatformLink>
    </li>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <span className="block rounded-xl bg-cream px-2.5 py-2 ring-1 ring-line">
      <span className="block text-[13.5px] font-semibold leading-tight text-ink">
        {value}
      </span>
      <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.1em] text-sage-deep">
        {label}
      </span>
    </span>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <p className="rounded-2xl border border-dashed border-sand/70 bg-cream/60 px-4 py-5 text-[12.5px] leading-relaxed text-ink-soft">
      {text}
    </p>
  );
}

function CompanyCard({
  company,
  busy,
  onDelete,
}: {
  company: CompanyView;
  busy: boolean;
  /** Missing on another member's public profile: no edit or delete there. */
  onDelete?: () => void;
}) {
  const isAdmin = company.myRole === "admin";

  return (
    <article className="flex h-full flex-col rounded-[22px] border border-line bg-white/70 p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-2xl bg-mist text-[12px] font-medium text-sage-dark">
          {company.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={company.logoUrl}
              alt={company.name}
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            (company.name.slice(0, 2) || "C").toUpperCase()
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-medium text-ink">
            {company.name}
          </p>
          <p className="mt-0.5 text-[11.5px] text-ink-faint">
            {company.kind === "brand" ? "Brand" : "Agency"} · {company.memberCount}{" "}
            member{company.memberCount === 1 ? "" : "s"}
          </p>
        </div>
        <span className="tag">{isAdmin ? "Admin" : "Member"}</span>
      </div>

      <div className="mt-auto flex items-center gap-2 pt-4">
        <Link
          href={`/app/companies/${company.id}`}
          className="btn btn-secondary btn-sm flex-1"
        >
          Open
        </Link>
        {isAdmin && onDelete ? (
          <>
            <Link
              href={`/app/companies/${company.id}/edit`}
              className="btn btn-secondary btn-sm flex-1"
            >
              <PencilIcon className="h-3.5 w-3.5" />
              Edit
            </Link>
            <button
              type="button"
              className="icon-button"
              aria-label={`Delete ${company.name}`}
              disabled={busy}
              onClick={onDelete}
            >
              <TrashIcon className="h-4 w-4" />
            </button>
          </>
        ) : null}
      </div>
    </article>
  );
}
