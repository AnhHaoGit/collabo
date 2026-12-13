"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Avatar } from "@/components/avatar";
import { ContactHidden } from "@/components/billing/shared";
import { FavouriteButton } from "@/components/favourite-button";
import { Chips } from "@/components/form/chip-select";
import { SectionCard } from "@/components/form/fields";
import { Gallery } from "@/components/gallery";
import { CompanyInviteCard } from "@/components/company/company-invites";
import { JoinCard } from "@/components/company/join-requests";
import { PlatformLink } from "@/components/platform-icon";
import { Tabs } from "@/components/tabs";
import {
  ArrowLeftIcon,
  BuildingIcon,
  CalendarIcon,
  ClockIcon,
  GlobeIcon,
  MailIcon,
  MapPinIcon,
  PencilIcon,
  PhoneIcon,
  TrashIcon,
  UserIcon,
  UsersIcon,
} from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import {
  InfoList,
  InfoRow,
  MetaEmpty,
  PageShell,
  StatTile,
} from "@/components/ui";
import type { CompanyDetail } from "@/lib/company-types";
import type { SearchKind } from "@/lib/search-types";
import { countryByCode } from "@/lib/profile";

export function CompanyDetailPage({
  companyId,
  backHref = "/app/profile",
  backLabel,
  favouriteKind,
}: {
  companyId: string;
  /** Where the back link goes. Search results point back to their own list. */
  backHref?: string;
  backLabel?: string;
  /** Shows a favourite button when the page is opened from search. */
  favouriteKind?: SearchKind;
}) {
  const router = useRouter();
  const { t } = usePreferences();
  const copy = t.company;

  const [detail, setDetail] = useState<CompanyDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [tab, setTab] = useState("overview");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await fetch(`/api/companies/${companyId}`, {
          cache: "no-store",
        });
        const data = (await response.json().catch(() => ({}))) as
          | CompanyDetail
          | { error?: string };

        if (!active) {
          return;
        }

        if (!response.ok || !("company" in data)) {
          setError(
            "error" in data && data.error ? data.error : t.toast.loadFailed,
          );
          setLoading(false);
          return;
        }

        setDetail(data as CompanyDetail);
        setLoading(false);
      } catch {
        if (active) {
          setError(t.toast.loadFailed);
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [companyId, reload, t.toast.loadFailed]);

  async function handleLeave() {
    if (!detail || leaving) return;
    if (!window.confirm(`Leave ${detail.company.name}? You will also leave all of its campaigns.`)) return;

    setLeaving(true);

    try {
      const me = await fetch("/api/profile", { cache: "no-store" });
      const { profile } = (await me.json()) as { profile?: { id?: string } };
      if (!me.ok || !profile?.id) throw new Error("profile");

      const response = await fetch(
        `/api/companies/${companyId}/members?userId=${encodeURIComponent(profile.id)}`,
        { method: "DELETE" },
      );

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        toast.error(data.error ?? t.toast.saveFailed);
        setLeaving(false);
        return;
      }

      toast.success(`You left ${detail.company.name}.`);
      router.push("/app/profile");
      router.refresh();
    } catch {
      toast.error(t.toast.saveFailed);
      setLeaving(false);
    }
  }

  async function handleDelete() {
    if (!detail) {
      return;
    }

    if (
      !window.confirm(
        `Delete the ${detail.company.name} profile?${detail.company.kind === "brand" ? " Its open campaigns will be cancelled and the team will leave them." : " Its team will leave the campaigns they joined for it."} This cannot be undone.`,
      )
    ) {
      return;
    }

    setDeleting(true);

    try {
      const response = await fetch(`/api/companies/${companyId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(data.error ?? t.toast.saveFailed);
        setDeleting(false);
        return;
      }

      toast.success(t.toast.companyDeleted);
      router.push("/app/profile");
      router.refresh();
    } catch {
      toast.error(t.toast.saveFailed);
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <PageShell>
        <div className="h-80 animate-pulse rounded-panel bg-white/50" />
      </PageShell>
    );
  }

  if (!detail) {
    return (
      <PageShell>
        <p role="alert" className="alert alert-error">
          {error ?? t.toast.loadFailed}
        </p>
        <Link href={backHref} className="btn btn-secondary mt-4">
          {backLabel ?? t.profile.back}
        </Link>
      </PageShell>
    );
  }

  const { company, members } = detail;
  const isAdmin = company.myRole === "admin";
  const isBrand = company.kind === "brand";
  const typeLabel = isBrand ? copy.typeBrand : copy.typeAgency;
  const country = countryByCode(company.phoneCountry);

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "details", label: isBrand ? "Brand details" : "Agency details" },
    ...(isBrand
      ? [
          {
            id: "products",
            label: "Products",
            count: company.productMedia.length,
          },
        ]
      : []),
    { id: "team", label: "Team", count: members.length },
  ];

  const activeTab = tabs.some((item) => item.id === tab) ? tab : "overview";

  return (
    <PageShell>
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        {backLabel ?? t.profile.back}
      </Link>

      <section className="mt-4 overflow-hidden rounded-panel border border-line bg-white shadow-soft">
        <div className="relative h-32 w-full sm:h-44">
          {company.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={company.coverUrl}
              alt=""
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="panel-deep h-full w-full" />
          )}
        </div>

        <div className="px-5 pb-6 sm:px-8 sm:pb-7">
          <span className="relative z-10 -mt-11 grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-3xl bg-cream text-lg font-medium text-sage-dark ring-4 ring-white sm:-mt-14 sm:h-24 sm:w-24">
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

          <div className="mt-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h1 className="break-words text-[1.7rem] font-light leading-[1.15] tracking-[-0.03em] text-ink sm:text-[2.05rem]">
                  {company.name}
                </h1>
                <span className="tag">{typeLabel}</span>
              </div>
              <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-ink-soft">
                {company.tagline || copy.empty.tagline}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {favouriteKind && !company.myRole ? (
                <FavouriteButton kind={favouriteKind} targetId={company.id} />
              ) : null}
              {isAdmin ? (
                <>
                  <Link
                    href={`/app/companies/${company.id}/edit`}
                    className="btn btn-primary btn-sm"
                  >
                    <PencilIcon className="h-3.5 w-3.5" />
                    {copy.actions.editProfile}
                  </Link>
                  <Link
                    href={`/app/companies/${company.id}/team`}
                    className="btn btn-secondary btn-sm"
                  >
                    <UsersIcon className="h-3.5 w-3.5" />
                    {copy.actions.manageTeam}
                  </Link>
                </>
              ) : null}
            </div>
          </div>

          {company.socials.length ? (
            <ul className="mt-5 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {company.socials.map((item) => (
                <li key={`${item.platform}-${item.url}`}>
                  <PlatformLink platform={item.platform} url={item.url} />
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <StatTile
              icon={<CalendarIcon className="h-[18px] w-[18px]" />}
              label={copy.fields.foundedYear}
              value={company.foundedYear ? String(company.foundedYear) : "—"}
            />
            <StatTile
              icon={<UsersIcon className="h-[18px] w-[18px]" />}
              label={copy.fields.teamSize}
              value={company.teamSize ? String(company.teamSize) : "—"}
            />
            <StatTile
              icon={<UserIcon className="h-[18px] w-[18px]" />}
              label={copy.fields.memberCount}
              value={String(company.memberCount)}
            />
            <StatTile
              icon={<BuildingIcon className="h-[18px] w-[18px]" />}
              label={copy.fields.kind}
              value={typeLabel}
            />
          </div>
        </div>
      </section>

      <div className="mt-5">
        <Tabs items={tabs} active={activeTab} onChange={setTab} />
      </div>

      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          {activeTab === "overview" ? (
            <SectionCard title={copy.sections.about}>
              <p className="whitespace-pre-line text-[14px] leading-[1.7] text-ink-soft">
                {company.description || copy.empty.description}
              </p>
            </SectionCard>
          ) : null}

          {activeTab === "details" && isBrand ? (
            <SectionCard title={copy.sections.brand}>
              <div className="grid gap-2.5">
                <div className="info-tile">
                  <p className="meta-label mb-2.5">{copy.fields.industries}</p>
                  {company.industries.length ? (
                    <Chips items={company.industries} />
                  ) : (
                    <MetaEmpty>{copy.empty.industries}</MetaEmpty>
                  )}
                </div>

                <div className="info-tile">
                  <p className="meta-label mb-2.5">{copy.fields.targetAudience}</p>
                  <p className="meta-value whitespace-pre-line">
                    {company.targetAudience || copy.empty.audience}
                  </p>
                </div>

                <div className="info-tile">
                  <p className="meta-label mb-2.5">{copy.fields.storeLinks}</p>
                  {company.storeLinks.length ? (
                    <ul className="grid gap-2.5 sm:grid-cols-2">
                      {company.storeLinks.map((item) => (
                        <li key={`${item.platform}-${item.url}`}>
                          <PlatformLink platform={item.platform} url={item.url} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <MetaEmpty>{copy.empty.storeLinks}</MetaEmpty>
                  )}
                </div>
              </div>
            </SectionCard>
          ) : null}

          {activeTab === "details" && !isBrand ? (
            <SectionCard title={copy.sections.agency}>
              <div className="grid gap-2.5">
                <div className="info-tile">
                  <p className="meta-label mb-2.5">{copy.fields.services}</p>
                  {company.services.length ? (
                    <Chips items={company.services} />
                  ) : (
                    <MetaEmpty>{copy.empty.services}</MetaEmpty>
                  )}
                </div>
                <div className="info-tile">
                  <p className="meta-label mb-2.5">{copy.fields.pricingModels}</p>
                  {company.pricingModels.length ? (
                    <Chips items={company.pricingModels} />
                  ) : (
                    <MetaEmpty>{copy.empty.pricing}</MetaEmpty>
                  )}
                </div>
              </div>
            </SectionCard>
          ) : null}

          {activeTab === "products" && isBrand ? (
            <SectionCard title={copy.sections.media}>
              <Gallery
                items={company.productMedia}
                emptyText={copy.empty.media}
              />
            </SectionCard>
          ) : null}

          {activeTab === "team" ? (
            <SectionCard
              title={copy.sections.team}
              action={
                isAdmin ? (
                  <Link
                    href={`/app/companies/${company.id}/team`}
                    className="btn btn-secondary btn-sm"
                  >
                    <UsersIcon className="h-3.5 w-3.5" />
                    {copy.actions.manageTeam}
                  </Link>
                ) : null
              }
            >
              {members.length ? (
                <ul className="grid gap-2.5 sm:grid-cols-2">
                  {members.map((member) => (
                    <li
                      key={member.userId}
                      className="flex items-center gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3"
                    >
                      <Avatar
                        src={member.avatarUrl}
                        name={member.username}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-semibold text-ink">
                          {member.username}
                        </p>
                        <p className="truncate text-[11.5px] text-ink-faint">
                          {member.email}
                        </p>
                      </div>
                      <span className="tag">
                        {member.role === "admin" ? copy.admin : copy.member}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <MetaEmpty>{copy.empty.team}</MetaEmpty>
              )}
            </SectionCard>
          ) : null}
        </div>

        <aside className="space-y-5">
          {!company.myRole ? <CompanyInviteCard companyId={company.id} onJoined={() => setReload((value) => value + 1)} /> : null}

          {!company.myRole && company.kind === "brand" ? (
            <JoinCard companyId={company.id} companyName={company.name} />
          ) : null}

          <SectionCard title={copy.sections.contact}>
            <InfoList>
              {company.email ? (
                <InfoRow
                  icon={<MailIcon className="h-4 w-4" />}
                  label={copy.fields.email}
                >
                  <a className="transition-colors hover:text-sage" href={`mailto:${company.email}`}>
                    {company.email}
                  </a>
                </InfoRow>
              ) : null}
              {company.phone ? (
                <InfoRow
                  icon={<PhoneIcon className="h-4 w-4" />}
                  label={copy.fields.phone}
                >
                  <a className="transition-colors hover:text-sage" href={`tel:${company.phone}`}>
                    {country.flag} {company.phone}
                  </a>
                </InfoRow>
              ) : null}
              {company.website ? (
                <InfoRow
                  icon={<GlobeIcon className="h-4 w-4" />}
                  label={copy.fields.website}
                >
                  <a
                    className="transition-colors hover:text-sage"
                    href={company.website}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {company.website.replace(/^https?:\/\//, "")}
                  </a>
                </InfoRow>
              ) : null}
              {company.address ? (
                <InfoRow
                  icon={<MapPinIcon className="h-4 w-4" />}
                  label={copy.fields.address}
                >
                  {company.address}
                </InfoRow>
              ) : null}
              {detail?.contactHidden ? <ContactHidden /> : null}
              {!detail?.contactHidden &&
              !company.email &&
              !company.phone &&
              !company.website &&
              !company.address ? (
                <p className="rounded-2xl border border-dashed border-sand/70 bg-cream/60 px-4 py-5 text-[12.5px] text-ink-soft">
                  {copy.empty.contact}
                </p>
              ) : null}
            </InfoList>
          </SectionCard>

          {company.myRole ? (
            <section className="card-soft p-6">
              <h2 className="section-title">Leave this {company.kind}</h2>
              <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">
                You can belong to one {company.kind} at a time. Leaving also takes you out
                of all its campaigns.
              </p>
              <button
                type="button"
                className="btn btn-secondary btn-sm mt-4 w-full text-danger"
                onClick={handleLeave}
                disabled={leaving}
              >
                {leaving ? "Leaving…" : `Leave ${company.kind}`}
              </button>
            </section>
          ) : null}

          {/* Only admins can act on permissions; everyone else doesn't need the card. */}
          {isAdmin ? (
            <section className="card-soft p-6">
              <h2 className="section-title">{copy.sections.permissions}</h2>
              <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">
                Only admins can edit this profile, manage the team or delete the
                company.
              </p>
              <button
                type="button"
                className="btn btn-secondary btn-sm mt-4 w-full text-danger"
                onClick={handleDelete}
                disabled={deleting}
              >
                <TrashIcon className="h-3.5 w-3.5" />
                {deleting ? "Deleting…" : copy.actions.deleteCompany}
              </button>
            </section>
          ) : null}

          <section className="card-soft p-6">
            <h2 className="section-title">{t.profile.lastActive}</h2>
            <p className="meta-value mt-3 inline-flex items-center gap-2">
              <ClockIcon className="h-4 w-4 text-sage" />
              {new Date(company.updatedAt).toLocaleDateString("en", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </p>
          </section>
        </aside>
      </div>
    </PageShell>
  );
}
