"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Avatar } from "@/components/avatar";
import { Chips } from "@/components/form/chip-select";
import { SectionCard } from "@/components/form/fields";
import { Gallery } from "@/components/gallery";
import { PlatformIcon } from "@/components/platform-icon";
import { Tabs } from "@/components/tabs";
import {
  ArrowLeftIcon,
  ArrowUpRightIcon,
  BuildingIcon,
  ClockIcon,
  GlobeIcon,
  MailIcon,
  MapPinIcon,
  PencilIcon,
  PhoneIcon,
  TrashIcon,
  UsersIcon,
} from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import { PageShell } from "@/components/ui";
import type { CompanyDetail } from "@/lib/company-types";
import { countryByCode } from "@/lib/profile";

export function CompanyDetailPage({ companyId }: { companyId: string }) {
  const router = useRouter();
  const { t } = usePreferences();
  const copy = t.company;

  const [detail, setDetail] = useState<CompanyDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [tab, setTab] = useState("overview");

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
  }, [companyId, t.toast.loadFailed]);

  async function handleDelete() {
    if (!detail) {
      return;
    }

    if (
      !window.confirm(
        `Delete the ${detail.company.name} profile? This cannot be undone.`,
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
        <Link href="/app/profile" className="btn btn-secondary mt-4">
          {t.profile.back}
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
        href="/app/profile"
        className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        {t.profile.back}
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
            <ul className="mt-4 flex flex-wrap gap-2">
              {company.socials.map((item) => (
                <li key={`${item.platform}-${item.url}`}>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-line bg-cream py-1 pl-1 pr-3 text-[12px] text-ink-soft transition-colors hover:border-moss hover:text-sage-dark"
                  >
                    <PlatformIcon
                      platform={item.platform}
                      className="h-6 w-6 rounded-[8px]"
                    />
                    {item.platform}
                    <ArrowUpRightIcon className="h-3 w-3 text-ink-faint" />
                  </a>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Stat
              label={copy.fields.foundedYear}
              value={company.foundedYear ? String(company.foundedYear) : "—"}
            />
            <Stat
              label={copy.fields.teamSize}
              value={company.teamSize ? String(company.teamSize) : "—"}
            />
            <Stat
              label={copy.fields.memberCount}
              value={String(company.memberCount)}
            />
            <Stat label={copy.fields.kind} value={typeLabel} />
          </div>
        </div>
      </section>

      <div className="mt-5">
        <Tabs items={tabs} active={activeTab} onChange={setTab} />
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          {activeTab === "overview" ? (
            <SectionCard title={copy.sections.about}>
              <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-ink-soft">
                {company.description || copy.empty.description}
              </p>
            </SectionCard>
          ) : null}

          {activeTab === "details" && isBrand ? (
            <SectionCard title={copy.sections.brand}>
              <div className="space-y-5">
                <div>
                  <p className="field-label">{copy.fields.industries}</p>
                  {company.industries.length ? (
                    <Chips items={company.industries} />
                  ) : (
                    <p className="text-[12.5px] text-ink-faint">
                      {copy.empty.industries}
                    </p>
                  )}
                </div>

                <div>
                  <p className="field-label">{copy.fields.targetAudience}</p>
                  <p className="whitespace-pre-line text-[13px] leading-relaxed text-ink-soft">
                    {company.targetAudience || copy.empty.audience}
                  </p>
                </div>

                <div>
                  <p className="field-label">{copy.fields.storeLinks}</p>
                  {company.storeLinks.length ? (
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {company.storeLinks.map((item) => (
                        <li key={`${item.platform}-${item.url}`}>
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-3 rounded-2xl border border-line bg-cream px-3 py-2.5 transition-colors hover:border-moss"
                          >
                            <PlatformIcon platform={item.platform} />
                            <span className="min-w-0 flex-1">
                              <span className="block text-[12.5px] font-medium text-ink">
                                {item.platform}
                              </span>
                              <span className="block truncate text-[11.5px] text-ink-faint">
                                {item.url.replace(/^https?:\/\//, "")}
                              </span>
                            </span>
                            <ArrowUpRightIcon className="h-3.5 w-3.5 text-ink-faint" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[12.5px] text-ink-faint">
                      {copy.empty.storeLinks}
                    </p>
                  )}
                </div>
              </div>
            </SectionCard>
          ) : null}

          {activeTab === "details" && !isBrand ? (
            <SectionCard title={copy.sections.agency}>
              <div className="space-y-5">
                <div>
                  <p className="field-label">{copy.fields.services}</p>
                  {company.services.length ? (
                    <Chips items={company.services} />
                  ) : (
                    <p className="text-[12.5px] text-ink-faint">
                      {copy.empty.services}
                    </p>
                  )}
                </div>
                <div>
                  <p className="field-label">{copy.fields.pricingModels}</p>
                  {company.pricingModels.length ? (
                    <Chips items={company.pricingModels} />
                  ) : (
                    <p className="text-[12.5px] text-ink-faint">
                      {copy.empty.pricing}
                    </p>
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
                        <p className="truncate text-[12.5px] font-medium text-ink">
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
                <p className="text-[12.5px] text-ink-faint">{copy.empty.team}</p>
              )}
            </SectionCard>
          ) : null}
        </div>

        <aside className="space-y-5">
          <SectionCard title={copy.sections.contact}>
            <div className="space-y-4">
              {company.email ? (
                <InfoRow
                  icon={<MailIcon className="h-4 w-4" />}
                  label={copy.fields.email}
                >
                  <a className="link" href={`mailto:${company.email}`}>
                    {company.email}
                  </a>
                </InfoRow>
              ) : null}
              {company.phone ? (
                <InfoRow
                  icon={<PhoneIcon className="h-4 w-4" />}
                  label={copy.fields.phone}
                >
                  <a className="link" href={`tel:${company.phone}`}>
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
                    className="link"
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
              {!company.email &&
              !company.phone &&
              !company.website &&
              !company.address ? (
                <p className="rounded-2xl border border-dashed border-sand/70 bg-cream/60 px-4 py-5 text-[12.5px] text-ink-soft">
                  {copy.empty.contact}
                </p>
              ) : null}
            </div>
          </SectionCard>

          <section className="card-soft p-6">
            <p className="eyebrow">{copy.sections.permissions}</p>
            <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
              Only admins can edit this profile, manage the team or delete the
              company.
            </p>
            {isAdmin ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm mt-4 w-full text-danger"
                onClick={handleDelete}
                disabled={deleting}
              >
                <TrashIcon className="h-3.5 w-3.5" />
                {deleting ? "Deleting…" : copy.actions.deleteCompany}
              </button>
            ) : (
              <p className="mt-4 inline-flex items-center gap-1.5 text-[12px] text-ink-faint">
                <BuildingIcon className="h-3.5 w-3.5" />
                You are a member of this profile.
              </p>
            )}
          </section>

          <section className="card-soft p-6">
            <p className="eyebrow">{t.profile.lastActive}</p>
            <p className="mt-2 inline-flex items-center gap-2 text-[12.5px] text-ink-soft">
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
