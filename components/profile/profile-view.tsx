"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { Avatar } from "@/components/avatar";
import { Chips } from "@/components/form/chip-select";
import { SectionCard } from "@/components/form/fields";
import { Gallery } from "@/components/gallery";
import { PlatformIcon } from "@/components/platform-icon";
import { Tabs } from "@/components/tabs";
import {
  ArrowUpRightIcon,
  BriefcaseIcon,
  BuildingIcon,
  ClockIcon,
  GlobeIcon,
  LinkIcon,
  MailIcon,
  MapPinIcon,
  PencilIcon,
  PhoneIcon,
  PlusIcon,
  TrashIcon,
  UserIcon,
} from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import { PageShell } from "@/components/ui";
import type { CompanyView } from "@/lib/company-types";
import {
  countryByCode,
  type ProfileUser,
  type SocialStat,
} from "@/lib/profile";

type ProfileState = {
  loading: boolean;
  error: string | null;
  profile: ProfileUser | null;
  companies: CompanyView[];
  agencies: { id: string; name: string }[];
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

export function ProfileView() {
  const { t } = usePreferences();
  const copy = t.profile;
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
      const response = await fetch("/api/profile", { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as {
        profile?: ProfileUser;
        companies?: CompanyView[];
        agencies?: { id: string; name: string }[];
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
  }, [t.toast.loadFailed]);

  useEffect(() => {
    void load();
  }, [load]);

  async function deleteCompany(company: CompanyView) {
    if (
      !window.confirm(
        `Delete the ${company.name} profile? This removes the company page and its team list.`,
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
      <PageShell>
        <div className="h-72 animate-pulse rounded-panel bg-white/50" />
      </PageShell>
    );
  }

  if (!state.profile) {
    return (
      <PageShell>
        <p role="alert" className="alert alert-error">
          {state.error ?? t.toast.loadFailed}
        </p>
        <button type="button" className="btn btn-secondary mt-4" onClick={load}>
          Try again
        </button>
      </PageShell>
    );
  }

  const profile = state.profile;
  const isKol = profile.role === "kol";
  const isStaff = profile.role === "brand" || profile.role === "agency";
  const kol = profile.kol;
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
    <PageShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="eyebrow">{copy.eyebrow}</p>
        <p className="inline-flex items-center gap-1.5 text-[11.5px] text-ink-faint">
          <UserIcon className="h-3.5 w-3.5" />
          {copy.joined} {monthYear(profile.createdAt)}
        </p>
      </div>

      {/* Hero. The name sits below the cover so nothing overlaps the photo. */}
      <section className="mt-4 overflow-hidden rounded-panel border border-line bg-white shadow-soft">
        <div className="relative h-32 w-full sm:h-44">
          {kol?.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={kol.coverUrl}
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

            <div className="flex flex-wrap items-center gap-2">
              <Link href="/app/profile/edit" className="btn btn-primary btn-sm">
                <PencilIcon className="h-3.5 w-3.5" />
                {copy.edit}
              </Link>
              {isStaff ? (
                <Link
                  href="/app/companies/new"
                  className="btn btn-secondary btn-sm"
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  {companyProfileLabel}
                </Link>
              ) : null}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-ink-soft">
            {profile.location ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPinIcon className="h-3.5 w-3.5" />
                {profile.location}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5">
              <ClockIcon className="h-3.5 w-3.5" />
              {profile.timezone}
            </span>
            {kol?.languages.length ? (
              <span className="inline-flex items-center gap-1.5">
                <GlobeIcon className="h-3.5 w-3.5" />
                {kol.languages.slice(0, 4).join(" · ")}
              </span>
            ) : null}
            {agencyName ? (
              <span className="inline-flex items-center gap-1.5">
                <BuildingIcon className="h-3.5 w-3.5" />
                {agencyName}
              </span>
            ) : null}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {isKol ? (
              <>
                <Stat
                  label={copy.stats.followers}
                  value={totalFollowers ? compact(totalFollowers) : "—"}
                />
                <Stat
                  label={copy.stats.platforms}
                  value={String(kol?.platforms.length ?? 0)}
                />
                <Stat
                  label={copy.stats.niches}
                  value={String(kol?.niches.length ?? 0)}
                />
                <Stat
                  label={copy.stats.contributions}
                  value={String(kol?.featured.length ?? 0)}
                />
              </>
            ) : (
              <>
                <Stat
                  label={copy.stats.companies}
                  value={String(staff?.companyIds.length ?? 0)}
                />
                <Stat
                  label={copy.sections.workHistory}
                  value={String(staff?.workHistory.length ?? 0)}
                />
                <Stat
                  label={copy.fields.jobTitle}
                  value={staff?.jobs.length ? staff.jobs.join(", ") : copy.notSet}
                />
                <Stat
                  label={copy.fields.timezone}
                  value={profile.timezone.split("/").pop() ?? profile.timezone}
                />
              </>
            )}
          </div>
        </div>
      </section>

      <div className="mt-5">
        <Tabs items={tabs} active={activeTab} onChange={setTab} />
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          {activeTab === "overview" ? (
            <>
              <SectionCard title={copy.sections.about}>
                <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-ink-soft">
                  {bio}
                </p>
                {isKol && kol?.niches.length ? (
                  <div className="mt-4">
                    <p className="field-label">{copy.fields.niches}</p>
                    <Chips items={kol.niches} />
                  </div>
                ) : null}
              </SectionCard>

              {isKol ? (
                <SectionCard
                  title={copy.sections.platforms}
                  action={
                    <Link
                      href="/app/profile/edit"
                      className="btn btn-secondary btn-sm"
                    >
                      <PencilIcon className="h-3.5 w-3.5" />
                      {copy.edit}
                    </Link>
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
                    <Link
                      href="/app/profile/edit"
                      className="btn btn-secondary btn-sm"
                    >
                      <PencilIcon className="h-3.5 w-3.5" />
                      {copy.edit}
                    </Link>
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
                    <ul className="space-y-2">
                      {kol.cvLinks.map((url) => (
                        <li key={url}>
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-3 rounded-2xl border border-line bg-cream px-4 py-3 transition-colors hover:border-moss"
                          >
                            <span className="icon-chip h-8 w-8 rounded-xl">
                              <LinkIcon className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink">
                              {url}
                            </span>
                            <ArrowUpRightIcon className="h-4 w-4 text-ink-faint" />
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

          {activeTab === "creator" ? (
            <>
              <SectionCard title={copy.sections.creator}>
                <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                  <Detail label={copy.fields.gender}>
                    {pick(
                      copy.gender as unknown as Record<string, string>,
                      kol?.gender ?? "hidden",
                      copy.gender.hidden,
                    )}
                  </Detail>
                  <Detail label={copy.fields.paymentType}>
                    {pick(
                      copy.payment as unknown as Record<string, string>,
                      kol?.paymentType ?? "negotiable",
                      copy.payment.negotiable,
                    )}
                  </Detail>
                  <Detail label={copy.fields.availability}>
                    {pick(
                      copy.availability as unknown as Record<string, string>,
                      kol?.availability ?? "open",
                      copy.availability.open,
                    )}
                  </Detail>
                  <Detail label={copy.fields.leadTime}>
                    {kol?.leadTimeDays === null || kol?.leadTimeDays === undefined
                      ? copy.notSet
                      : `${kol.leadTimeDays} days`}
                  </Detail>
                  <Detail label={copy.fields.languages}>
                    {kol?.languages.length ? kol.languages.join(", ") : copy.notSet}
                  </Detail>
                  {agencyName ? (
                    <Detail label={copy.fields.agency}>{agencyName}</Detail>
                  ) : null}
                </dl>

                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <div>
                    <p className="field-label">{copy.fields.contentFormats}</p>
                    {kol?.contentFormats.length ? (
                      <Chips items={kol.contentFormats} />
                    ) : (
                      <p className="text-[12.5px] text-ink-faint">{copy.notSet}</p>
                    )}
                  </div>
                  <div>
                    <p className="field-label">{copy.fields.audienceAges}</p>
                    {kol?.audienceAges.length ? (
                      <Chips items={kol.audienceAges} />
                    ) : (
                      <p className="text-[12.5px] text-ink-faint">
                        {copy.empty.audience}
                      </p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <p className="field-label">
                      {copy.fields.rejectedIndustries}
                    </p>
                    {kol?.rejectedIndustries.length ? (
                      <Chips items={kol.rejectedIndustries} />
                    ) : (
                      <p className="text-[12.5px] text-ink-faint">{copy.notSet}</p>
                    )}
                  </div>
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
              <dl className="mb-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <Detail label={copy.fields.jobTitle}>
                  {staff?.jobs.length ? (
                    <Chips items={staff.jobs} />
                  ) : (
                    copy.notSet
                  )}
                </Detail>
                <Detail label={copy.fields.timezone}>{profile.timezone}</Detail>
              </dl>

              <div className="mb-5">
                <p className="field-label">{copy.sections.companies}</p>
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
                  <p className="text-[12.5px] text-ink-faint">
                    {copy.empty.companiesMember}
                  </p>
                )}
                <p className="mt-2 text-[11.5px] leading-relaxed text-ink-faint">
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
                <Link href="/app/companies/new" className="btn btn-secondary btn-sm">
                  <PlusIcon className="h-3.5 w-3.5" />
                  {companyProfileLabel}
                </Link>
              }
            >
              {state.companies.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {state.companies.map((company) => (
                    <CompanyCard
                      key={company.id}
                      company={company}
                      busy={busyCompany === company.id}
                      onDelete={() => void deleteCompany(company)}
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
                  <Link
                    href="/app/companies/new"
                    className="btn btn-primary btn-sm mx-auto mt-4"
                  >
                    <PlusIcon className="h-3.5 w-3.5" />
                    {companyProfileLabel}
                  </Link>
                </div>
              )}
            </SectionCard>
          ) : null}
        </div>

        <aside className="space-y-5">
          <SectionCard title={copy.sections.contact}>
            {profile.contactEmail || profile.phone || profile.website || profile.linkedinUrl ? (
              <div className="space-y-4">
                {profile.contactEmail ? (
                  <InfoRow
                    icon={<MailIcon className="h-4 w-4" />}
                    label={copy.fields.contactEmail}
                  >
                    <a className="link" href={`mailto:${profile.contactEmail}`}>
                      {profile.contactEmail}
                    </a>
                  </InfoRow>
                ) : null}
                {profile.phone ? (
                  <InfoRow
                    icon={<PhoneIcon className="h-4 w-4" />}
                    label={copy.fields.phone}
                  >
                    <a className="link" href={`tel:${profile.phone}`}>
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
                      className="link"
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
                    icon={<LinkIcon className="h-4 w-4" />}
                    label={copy.fields.linkedin}
                  >
                    <a
                      className="link"
                      href={profile.linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {profile.linkedinUrl.replace(/^https?:\/\//, "")}
                    </a>
                  </InfoRow>
                ) : null}
              </div>
            ) : (
              <Empty text={copy.empty.contact} />
            )}
          </SectionCard>

          <SectionCard title={copy.sections.details}>
            <div className="space-y-4">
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
                {profile.timezone}
              </InfoRow>
              <InfoRow
                icon={<BriefcaseIcon className="h-4 w-4" />}
                label={copy.fields.status}
              >
                {statusLabel}
              </InfoRow>
            </div>
          </SectionCard>

          <SectionCard title={copy.sections.account}>
            <div className="space-y-4">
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
            </div>
          </SectionCard>
        </aside>
      </div>
    </PageShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-line bg-cream px-4 py-3">
      <p className="text-[10px] uppercase leading-tight tracking-[0.14em] text-ink-faint">
        {label}
      </p>
      <p className="mt-1 truncate text-[1rem] font-light leading-tight text-ink">
        {value}
      </p>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="field-label">{label}</dt>
      <dd className="text-[13px] text-ink">{children}</dd>
    </div>
  );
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
    <ol className="relative space-y-4 border-l border-line pl-5">
      {items.map((item, index) => (
        <li key={`${item.company}-${index}`} className="relative">
          <span className="absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full bg-sage" />
          <p className="text-[13px] font-medium text-ink">
            {item.role || roleLabel}
          </p>
          <p className="text-[12px] text-ink-soft">{item.company}</p>
          <p className="mt-0.5 text-[11.5px] text-ink-faint">
            {[item.startYear, item.isCurrent ? "now" : item.endYear]
              .filter(Boolean)
              .join(" — ")}
          </p>
        </li>
      ))}
    </ol>
  );
}

function PlatformCard({ item }: { item: SocialStat }) {
  return (
    <li className="rounded-2xl border border-line bg-cream p-4">
      <div className="flex items-center gap-2.5">
        <PlatformIcon platform={item.platform} />
        <p className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">
          {item.platform}
        </p>
        <a
          href={item.url}
          target="_blank"
          rel="noreferrer"
          className="text-ink-faint transition-colors hover:text-sage"
          aria-label={item.platform}
        >
          <ArrowUpRightIcon className="h-4 w-4" />
        </a>
      </div>
      <p className="mt-2 text-[1.4rem] font-light leading-none tracking-[-0.02em] text-ink">
        {compact(item.followers)}
        <span className="ml-1 text-[10.5px] uppercase tracking-[0.14em] text-ink-faint">
          followers
        </span>
      </p>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        <MiniStat label="Likes" value={compact(item.avgLikes)} />
        <MiniStat label="Views" value={compact(item.avgViews)} />
        <MiniStat label="Comments" value={compact(item.avgComments)} />
      </dl>
      <p className="mt-3 text-[11px] text-ink-faint">
        {item.postsPerWeek ?? "—"} posts / week
        {item.updatedAt ? ` · updated ${dayMonth(item.updatedAt)}` : ""}
      </p>
    </li>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/70 px-2 py-1.5">
      <dt className="text-[9.5px] uppercase tracking-[0.1em] text-ink-faint">
        {label}
      </dt>
      <dd className="text-[12.5px] font-medium text-ink">{value}</dd>
    </div>
  );
}

function InfoRow({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-mist text-sage-dark">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[10.5px] uppercase tracking-[0.14em] text-ink-faint">
          {label}
        </p>
        <div className="mt-0.5 break-words text-[13px] text-ink">{children}</div>
      </div>
    </div>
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
  onDelete: () => void;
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
        {isAdmin ? (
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
