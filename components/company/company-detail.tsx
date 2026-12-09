"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/avatar";
import {
  ArrowLeftIcon,
  ArrowUpRightIcon,
  BuildingIcon,
  GlobeIcon,
  MailIcon,
  MapPinIcon,
  PencilIcon,
  PhoneIcon,
  TrashIcon,
  UsersIcon,
} from "@/components/icons";
import { PageShell } from "@/components/ui";
import type { CompanyDetail } from "@/lib/company-types";

export function CompanyDetailPage({ companyId }: { companyId: string }) {
  const router = useRouter();
  const [detail, setDetail] = useState<CompanyDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);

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
            "error" in data && data.error
              ? data.error
              : "We couldn't load this company.",
          );
          setLoading(false);
          return;
        }

        setDetail(data as CompanyDetail);
        setLoading(false);
      } catch {
        if (active) {
          setError("Something went wrong. Please reload the page.");
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [companyId]);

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
    setError(null);

    try {
      const response = await fetch(`/api/companies/${companyId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(data.error ?? "We couldn't delete this company.");
        setDeleting(false);
        return;
      }

      router.push("/app/profile");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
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
          {error ?? "We couldn't load this company."}
        </p>
        <Link href="/app/profile" className="btn btn-secondary mt-4">
          Back to profile
        </Link>
      </PageShell>
    );
  }

  const { company, members } = detail;
  const isAdmin = company.myRole === "admin";

  return (
    <PageShell>
      <Link
        href="/app/profile"
        className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        Back to profile
      </Link>

      {error ? (
        <p role="alert" className="alert alert-error mt-4">
          {error}
        </p>
      ) : null}

      <section className="relative mt-5 overflow-hidden rounded-panel panel-deep px-6 py-8 text-cream shadow-soft sm:px-9 sm:py-10">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full border border-cream/15" />
          <div className="absolute -bottom-28 left-1/4 h-64 w-64 rounded-full bg-moss/15 blur-3xl" />
        </div>

        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="flex min-w-0 items-center gap-4">
            <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-cream/15 text-lg font-medium text-cream">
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
            <div className="min-w-0">
              <p className="eyebrow eyebrow-light">
                {company.kind === "brand" ? "Brand" : "Agency"}
                {company.myRole ? ` · You are ${company.myRole}` : ""}
              </p>
              <h1 className="mt-2 break-words text-[1.9rem] font-light leading-[1.1] tracking-[-0.03em] sm:text-[2.3rem]">
                {company.name}
              </h1>
              <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-cream/70">
                {company.tagline ||
                  company.description ||
                  "No description yet."}
              </p>
            </div>
          </div>

          {isAdmin ? (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/app/companies/${company.id}/edit`}
                className="btn btn-cream btn-sm"
              >
                <PencilIcon className="h-3.5 w-3.5" />
                Edit profile
              </Link>
              <Link
                href={`/app/companies/${company.id}/team`}
                className="btn btn-outline-light btn-sm"
              >
                <UsersIcon className="h-3.5 w-3.5" />
                Manage team
              </Link>
            </div>
          ) : null}
        </div>

        <div className="relative mt-7 grid gap-3 sm:grid-cols-3">
          <Stat label="Members" value={String(company.memberCount)} />
          <Stat
            label="Industry"
            value={company.industry || "Not set"}
          />
          <Stat label="Profile type" value={company.kind === "brand" ? "Brand" : "Agency"} />
        </div>
      </section>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          <section className="card p-6 sm:p-7">
            <h2 className="text-[14.5px] font-medium text-ink">About</h2>
            <p className="mt-3 whitespace-pre-line text-[13.5px] leading-relaxed text-ink-soft">
              {company.description || "No description yet."}
            </p>
          </section>

          <section className="card p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[14.5px] font-medium text-ink">Team</h2>
              {isAdmin ? (
                <Link
                  href={`/app/companies/${company.id}/team`}
                  className="btn btn-secondary btn-sm"
                >
                  <UsersIcon className="h-3.5 w-3.5" />
                  Manage team
                </Link>
              ) : null}
            </div>

            {members.length ? (
              <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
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
                      {member.role === "admin" ? "Admin" : "Member"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-[12.5px] text-ink-faint">
                No team members yet.
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="card p-6 sm:p-7">
            <h2 className="text-[14.5px] font-medium text-ink">Contact</h2>
            <div className="mt-4 space-y-4">
              <ContactRow
                icon={<MailIcon className="h-4 w-4" />}
                label="Email"
              >
                {company.email ? (
                  <a className="link" href={`mailto:${company.email}`}>
                    {company.email}
                  </a>
                ) : (
                  "Not set"
                )}
              </ContactRow>
              <ContactRow
                icon={<PhoneIcon className="h-4 w-4" />}
                label="Phone"
              >
                {company.phone || "Not set"}
              </ContactRow>
              <ContactRow
                icon={<GlobeIcon className="h-4 w-4" />}
                label="Website"
              >
                {company.website ? (
                  <a
                    className="link inline-flex items-center gap-1"
                    href={company.website}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {company.website}
                    <ArrowUpRightIcon className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  "Not set"
                )}
              </ContactRow>
              <ContactRow
                icon={<MapPinIcon className="h-4 w-4" />}
                label="Address"
              >
                {company.address || "Not set"}
              </ContactRow>
            </div>
          </section>

          <section className="card p-6 sm:p-7">
            <h2 className="text-[14.5px] font-medium text-ink">
              Company admin
            </h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
              Only admins can edit this profile, manage the team or delete the
              company.
            </p>
            {isAdmin ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm mt-4 text-danger"
                onClick={handleDelete}
                disabled={deleting}
              >
                <TrashIcon className="h-3.5 w-3.5" />
                {deleting ? "Deleting…" : "Delete company profile"}
              </button>
            ) : (
              <p className="mt-4 inline-flex items-center gap-1.5 text-[12px] text-ink-faint">
                <BuildingIcon className="h-3.5 w-3.5" />
                Ask an admin for changes.
              </p>
            )}
          </section>
        </aside>
      </div>
    </PageShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-cream/15 bg-white/5 px-4 py-3">
      <p className="text-[10.5px] uppercase tracking-[0.16em] text-cream/55">
        {label}
      </p>
      <p className="mt-1 truncate text-[1rem] font-light text-cream">
        {value}
      </p>
    </div>
  );
}

function ContactRow({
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
        <div className="mt-0.5 break-words text-[13px] text-ink">
          {children}
        </div>
      </div>
    </div>
  );
}
