"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/avatar";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BriefcaseIcon,
  BuildingIcon,
  GlobeIcon,
  LinkIcon,
  MailIcon,
  MapPinIcon,
  PencilIcon,
  PhoneIcon,
  PlayIcon,
  PlusIcon,
  TrashIcon,
  UserIcon,
} from "@/components/icons";
import { ProfileForm } from "@/components/profile/profile-form";
import type { CompanyView } from "@/lib/company-types";
import type { ProfileUser } from "@/lib/profile";
import { ROLE_META } from "@/lib/validation";

type ProfileState = {
  loading: boolean;
  error: string | null;
  profile: ProfileUser | null;
  companies: CompanyView[];
};

function formatCount(value: number | null) {
  if (value === null) {
    return "—";
  }

  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function formatMonth(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
  }).format(date);
}

export function ProfileView() {
  const [state, setState] = useState<ProfileState>({
    loading: true,
    error: null,
    profile: null,
    companies: [],
  });
  const [editing, setEditing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/profile", { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as {
        profile?: ProfileUser;
        companies?: CompanyView[];
        error?: string;
      };

      if (!response.ok || !data.profile) {
        setState({
          loading: false,
          error: data.error ?? "We couldn't load your profile.",
          profile: null,
          companies: [],
        });
        return;
      }

      setState({
        loading: false,
        error: null,
        profile: data.profile,
        companies: data.companies ?? [],
      });
    } catch {
      setState({
        loading: false,
        error: "Something went wrong. Please reload the page.",
        profile: null,
        companies: [],
      });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleDeleteCompany(company: CompanyView) {
    if (
      !window.confirm(
        `Delete the ${company.name} profile? The company page and its team list will be removed.`,
      )
    ) {
      return;
    }

    setActionError(null);

    try {
      const response = await fetch(`/api/companies/${company.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setActionError(data.error ?? "We couldn't delete this company.");
        return;
      }

      setState((prev) => ({
        ...prev,
        companies: prev.companies.filter((item) => item.id !== company.id),
      }));
    } catch {
      setActionError("Something went wrong. Please try again.");
    }
  }

  if (state.loading) {
    return (
      <div className="mx-auto w-full max-w-6xl px-6 py-10 sm:px-8 lg:px-12 lg:py-14">
        <div className="h-64 animate-pulse rounded-panel bg-white/50" />
      </div>
    );
  }

  if (!state.profile) {
    return (
      <div className="mx-auto w-full max-w-6xl px-6 py-10 sm:px-8 lg:px-12 lg:py-14">
        <p role="alert" className="alert alert-error">
          {state.error ?? "We couldn't load your profile."}
        </p>
        <button type="button" className="btn btn-secondary mt-4" onClick={load}>
          Try again
        </button>
      </div>
    );
  }

  const profile = state.profile;
  const kol = profile.kol;
  const roleMeta = profile.role ? ROLE_META[profile.role] : null;
  const isKol = profile.role === "kol";
  const canCreateCompany =
    profile.role === "brand" || profile.role === "agency";
  const displayName = profile.displayName || profile.username;
  const bio =
    profile.bio ||
    (isKol
      ? "Add a short introduction so brands know what you make and who watches it."
      : "Add a short introduction so creators know who you are and how you work.");

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-10 sm:px-8 lg:px-12 lg:py-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="eyebrow">Your profile</p>
        <span className="tag">{roleMeta ? roleMeta.label : "Collabo member"}</span>
      </div>

      <section className="relative mt-5 overflow-hidden rounded-panel panel-deep px-6 py-8 text-cream shadow-soft sm:px-9 sm:py-10">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full border border-cream/15" />
          <div className="absolute -right-4 -top-10 h-40 w-40 rounded-full border border-cream/10" />
          <div className="absolute -bottom-28 left-1/4 h-64 w-64 rounded-full bg-moss/15 blur-3xl" />
        </div>

        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="flex min-w-0 flex-wrap items-center gap-5">
            <Avatar
              src={profile.avatarUrl}
              name={displayName}
              size="xl"
              className="ring-2 ring-cream/25"
            />

            <div className="min-w-0">
              <p className="eyebrow eyebrow-light">@{profile.username}</p>
              <h1 className="mt-2 break-words text-[1.9rem] font-light leading-[1.1] tracking-[-0.03em] sm:text-[2.3rem]">
                {displayName}
                <span className="text-moss">.</span>
              </h1>
              <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-cream/70">
                {profile.headline || bio}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-cream/65">
                {profile.location ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPinIcon className="h-3.5 w-3.5" />
                    {profile.location}
                  </span>
                ) : null}
                {profile.companyName ? (
                  <span className="inline-flex items-center gap-1.5">
                    <BuildingIcon className="h-3.5 w-3.5" />
                    {profile.companyName}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1.5">
                  <UserIcon className="h-3.5 w-3.5" />
                  Joined {formatMonth(profile.createdAt)}
                </span>
              </div>
            </div>
          </div>

          {!editing ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn btn-cream btn-sm"
                onClick={() => setEditing(true)}
              >
                <PencilIcon className="h-3.5 w-3.5" />
                Edit profile
              </button>
              {canCreateCompany ? (
                <Link
                  href="/app/companies/new"
                  className="btn btn-outline-light btn-sm"
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  Create company
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>

        {isKol ? (
          <div className="relative mt-7 grid gap-3 sm:grid-cols-4">
            <StatTile label="Followers" value={formatCount(kol?.followers ?? null)} />
            <StatTile
              label="Niches"
              value={String(kol?.niches.length ?? 0)}
            />
            <StatTile
              label="Campaigns"
              value={String(kol?.campaigns.length ?? 0)}
            />
            <StatTile
              label="Sample videos"
              value={String(kol?.videos.length ?? 0)}
            />
          </div>
        ) : null}
      </section>

      {editing ? (
        <ProfileForm
          profile={profile}
          onCancel={() => setEditing(false)}
          onSaved={(next) => {
            setState((prev) => ({ ...prev, profile: next }));
            setEditing(false);
          }}
        />
      ) : (
        <>
          <div className="mt-6 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
            <div className="space-y-5">
              <SectionCard title="About">
                <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-ink-soft">
                  {bio}
                </p>
                {profile.headline ? (
                  <p className="mt-3 inline-flex rounded-full bg-mist px-3 py-1 text-[11.5px] text-sage-dark">
                    {profile.headline}
                  </p>
                ) : null}
              </SectionCard>

              {isKol ? (
                <>
                  <SectionCard title="Reach & niches">
                    <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.14em] text-ink-faint">
                          Followers
                        </p>
                        <p className="mt-1 text-[1.7rem] font-light tracking-[-0.02em] text-ink">
                          {formatCount(kol?.followers ?? null)}
                        </p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] uppercase tracking-[0.14em] text-ink-faint">
                          Niches
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {kol?.niches.length ? (
                            kol.niches.map((niche) => (
                              <span key={niche} className="tag">
                                {niche}
                              </span>
                            ))
                          ) : (
                            <p className="text-[12.5px] text-ink-faint">
                              No niches yet.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </SectionCard>

                  <SectionCard title="Social links">
                    {kol?.socialLinks.length ? (
                      <ul className="grid gap-2.5 sm:grid-cols-2">
                        {kol.socialLinks.map((link) => (
                          <li key={`${link.platform}-${link.url}`}>
                            <a
                              href={link.url}
                              target="_blank"
                              rel="noreferrer"
                              className="group flex items-center gap-3 rounded-2xl border border-line bg-cream px-4 py-3 transition-colors hover:border-moss"
                            >
                              <span className="icon-chip h-8 w-8 rounded-xl">
                                <LinkIcon className="h-4 w-4" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-[12.5px] font-medium text-ink">
                                  {link.platform}
                                </span>
                                <span className="block truncate text-[11.5px] text-ink-faint">
                                  {link.url}
                                </span>
                              </span>
                              <ArrowUpRightIcon className="h-4 w-4 shrink-0 text-ink-faint transition-colors group-hover:text-sage" />
                            </a>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <EmptyLine text="No social links yet. Add TikTok, Instagram, YouTube and more." />
                    )}
                  </SectionCard>

                  <SectionCard title="Campaigns joined">
                    {kol?.campaigns.length ? (
                      <ul className="space-y-2.5">
                        {kol.campaigns.map((campaign) => (
                          <li
                            key={`${campaign.name}-${campaign.brand}`}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3"
                          >
                            <div className="min-w-0">
                              <p className="text-[13px] font-medium text-ink">
                                {campaign.name}
                              </p>
                              <p className="mt-0.5 text-[11.5px] text-ink-faint">
                                {[campaign.brand, campaign.year]
                                  .filter(Boolean)
                                  .join(" · ") || "Campaign"}
                              </p>
                            </div>
                            <span className="tag">Campaign</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <EmptyLine text="No campaigns listed yet. Add the campaigns you worked on." />
                    )}
                  </SectionCard>

                  <SectionCard title="Sample videos">
                    {kol?.videos.length ? (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {kol.videos.map((video) => (
                          <a
                            key={video.url}
                            href={video.url}
                            target="_blank"
                            rel="noreferrer"
                            className="group flex items-start gap-3 rounded-2xl border border-line bg-cream p-4 transition-colors hover:border-moss"
                          >
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sage text-white">
                              <PlayIcon className="h-4 w-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-[12.5px] font-medium text-ink">
                                {video.title || "Sample video"}
                              </span>
                              <span className="mt-0.5 block truncate text-[11.5px] text-ink-faint">
                                {video.url}
                              </span>
                            </span>
                          </a>
                        ))}
                      </div>
                    ) : (
                      <EmptyLine text="No sample videos yet. Drop links to your best clips." />
                    )}
                  </SectionCard>

                  <SectionCard title="Press & mentions">
                    {kol?.press.length ? (
                      <ul className="space-y-3">
                        {kol.press.map((item) => (
                          <li
                            key={`${item.title}-${item.url}`}
                            className="flex items-start gap-3"
                          >
                            <span className="mt-0.5 icon-chip h-8 w-8 rounded-xl">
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
                      <EmptyLine text="No press mentions yet. Add articles that talk about you." />
                    )}
                  </SectionCard>
                </>
              ) : null}

              <SectionCard
                title="Company profiles"
                action={
                  canCreateCompany ? (
                    <Link
                      href="/app/companies/new"
                      className="btn btn-secondary btn-sm"
                    >
                      <PlusIcon className="h-3.5 w-3.5" />
                      New profile
                    </Link>
                  ) : null
                }
              >
                {actionError ? (
                  <p role="alert" className="alert alert-error mb-4">
                    {actionError}
                  </p>
                ) : null}

                {state.companies.length ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {state.companies.map((company) => (
                      <CompanyCard
                        key={company.id}
                        company={company}
                        onDelete={() => handleDeleteCompany(company)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-sand/70 px-5 py-8 text-center">
                    <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-mist text-sage-dark">
                      <BuildingIcon className="h-[18px] w-[18px]" />
                    </span>
                    <p className="mt-3 text-[13px] font-medium text-ink">
                      {canCreateCompany
                        ? "No company profile yet"
                        : "Not part of a company yet"}
                    </p>
                    <p className="mx-auto mt-1 max-w-sm text-[12px] leading-relaxed text-ink-soft">
                      {canCreateCompany
                        ? "Create a brand or agency profile. You become its admin and can add your team."
                        : "Ask a brand or agency admin to add you to their team."}
                    </p>
                    {canCreateCompany ? (
                      <Link
                        href="/app/companies/new"
                        className="btn btn-primary btn-sm mx-auto mt-4"
                      >
                        <PlusIcon className="h-3.5 w-3.5" />
                        Create company profile
                      </Link>
                    ) : null}
                  </div>
                )}
              </SectionCard>
            </div>

            <aside className="space-y-5">
              <SectionCard title="Contact">
                {profile.contactEmail || profile.phone || profile.website ? (
                  <div className="space-y-4">
                    {profile.contactEmail ? (
                      <InfoRow icon={<MailIcon className="h-4 w-4" />} label="Email">
                        <a className="link" href={`mailto:${profile.contactEmail}`}>
                          {profile.contactEmail}
                        </a>
                      </InfoRow>
                    ) : null}
                    {profile.phone ? (
                      <InfoRow icon={<PhoneIcon className="h-4 w-4" />} label="Phone">
                        <a className="link" href={`tel:${profile.phone}`}>
                          {profile.phone}
                        </a>
                      </InfoRow>
                    ) : null}
                    {profile.website ? (
                      <InfoRow
                        icon={<GlobeIcon className="h-4 w-4" />}
                        label="Website"
                      >
                        <a
                          className="link"
                          href={profile.website}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {profile.website}
                        </a>
                      </InfoRow>
                    ) : null}
                  </div>
                ) : (
                  <EmptyLine text="No contact details yet. Use Edit profile to add them." />
                )}
              </SectionCard>

              {!isKol && (profile.companyName || profile.companyRole) ? (
                <SectionCard title="Work">
                  <div className="space-y-4">
                    {profile.companyName ? (
                      <InfoRow
                        icon={<BuildingIcon className="h-4 w-4" />}
                        label="Company"
                      >
                        {profile.companyName}
                      </InfoRow>
                    ) : null}
                    {profile.companyRole ? (
                      <InfoRow
                        icon={<BriefcaseIcon className="h-4 w-4" />}
                        label="Role"
                      >
                        {profile.companyRole}
                      </InfoRow>
                    ) : null}
                  </div>
                </SectionCard>
              ) : null}

              <SectionCard title="Account">
                <div className="space-y-4">
                  <InfoRow
                    icon={<UserIcon className="h-4 w-4" />}
                    label="Username"
                  >
                    @{profile.username}
                  </InfoRow>
                  <InfoRow icon={<MailIcon className="h-4 w-4" />} label="Sign-in email">
                    {profile.email}
                  </InfoRow>
                  <InfoRow
                    icon={<BriefcaseIcon className="h-4 w-4" />}
                    label="Role"
                  >
                    {roleMeta?.label ?? "Collabo member"}
                  </InfoRow>
                </div>
              </SectionCard>

              <section className="card-soft p-6">
                <p className="eyebrow">Tip</p>
                <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
                  {isKol
                    ? "Creators with social links, sample videos and past campaigns get more invites."
                    : "Add a contact email and website so creators can reach you fast."}
                </p>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm mt-4"
                  onClick={() => setEditing(true)}
                >
                  Complete your profile
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </button>
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-cream/15 bg-white/5 px-4 py-3">
      <p className="text-[10.5px] uppercase tracking-[0.16em] text-cream/55">
        {label}
      </p>
      <p className="mt-1 text-[1.25rem] font-light text-cream">{value}</p>
    </div>
  );
}

function SectionCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="card p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[14.5px] font-medium text-ink">{title}</h2>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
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

function EmptyLine({ text }: { text: string }) {
  return (
    <p className="rounded-2xl border border-dashed border-sand/70 bg-cream/60 px-4 py-5 text-[12.5px] leading-relaxed text-ink-soft">
      {text}
    </p>
  );
}

function CompanyCard({
  company,
  onDelete,
}: {
  company: CompanyView;
  onDelete: () => void;
}) {
  const isAdmin = company.myRole === "admin";

  return (
    <article className="rounded-[22px] border border-line bg-white/70 p-5">
      <div className="flex items-start gap-3">
        <CompanyMark company={company} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-medium text-ink">
            {company.name}
          </p>
          <p className="mt-0.5 text-[11.5px] text-ink-faint">
            {company.kind === "brand" ? "Brand" : "Agency"} ·{" "}
            {company.memberCount} member{company.memberCount === 1 ? "" : "s"}
          </p>
        </div>
        <span className="tag">{isAdmin ? "Admin" : "Member"}</span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Link
          href={`/app/companies/${company.id}`}
          className="btn btn-secondary btn-sm"
        >
          Open
        </Link>
        {isAdmin ? (
          <>
            <Link
              href={`/app/companies/${company.id}/edit`}
              className="btn btn-secondary btn-sm"
            >
              <PencilIcon className="h-3.5 w-3.5" />
              Edit
            </Link>
            <button
              type="button"
              className="btn btn-secondary btn-sm text-danger"
              onClick={onDelete}
            >
              <TrashIcon className="h-3.5 w-3.5" />
              Delete
            </button>
          </>
        ) : null}
      </div>
    </article>
  );
}

export function CompanyMark({ company }: { company: CompanyView }) {
  const initials = useMemo(
    () =>
      company.name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase() || "C",
    [company.name],
  );

  return (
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
        initials
      )}
    </span>
  );
}
