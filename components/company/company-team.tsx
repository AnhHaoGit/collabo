"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Avatar } from "@/components/avatar";
import {
  ArrowLeftIcon,
  PlusIcon,
  ShieldIcon,
  TrashIcon,
  UsersIcon,
} from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import { PageShell } from "@/components/ui";
import { JoinRequestsSection } from "@/components/company/join-requests";
import type { CompanyDetail, CompanyMemberRole } from "@/lib/company-types";

export function CompanyTeamPage({ companyId }: { companyId: string }) {
  const { t } = usePreferences();
  const copy = t.company;

  const [detail, setDetail] = useState<CompanyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [identifier, setIdentifier] = useState("");
  const [adding, setAdding] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/companies/${companyId}`, {
        cache: "no-store",
      });
      const data = (await response.json().catch(() => ({}))) as
        | CompanyDetail
        | { error?: string };

      if (!response.ok || !("company" in data)) {
        setError(
          "error" in data && data.error ? data.error : t.toast.loadFailed,
        );
        setLoading(false);
        return;
      }

      setDetail(data as CompanyDetail);
      setError(null);
      setLoading(false);
    } catch {
      setError(t.toast.loadFailed);
      setLoading(false);
    }
  }, [companyId, t.toast.loadFailed]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (adding || !identifier.trim()) {
      return;
    }

    setAdding(true);

    try {
      const response = await fetch(`/api/companies/${companyId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim() }),
      });

      const data = (await response.json().catch(() => ({}))) as
        | CompanyDetail
        | { error?: string };

      if (!response.ok || !("company" in data)) {
        toast.error(
          "error" in data && data.error ? data.error : t.toast.saveFailed,
        );
        setAdding(false);
        return;
      }

      setDetail(data as CompanyDetail);
      setIdentifier("");
      toast.success(t.toast.memberAdded);
      setAdding(false);
    } catch {
      toast.error(t.toast.saveFailed);
      setAdding(false);
    }
  }

  async function changeRole(userId: string, role: CompanyMemberRole) {
    setBusyUserId(userId);

    try {
      const response = await fetch(`/api/companies/${companyId}/members`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, role }),
      });

      const data = (await response.json().catch(() => ({}))) as
        | CompanyDetail
        | { error?: string };

      if (!response.ok || !("company" in data)) {
        toast.error(
          "error" in data && data.error ? data.error : t.toast.saveFailed,
        );
        setBusyUserId(null);
        return;
      }

      setDetail(data as CompanyDetail);
      toast.success(t.toast.roleUpdated);
      setBusyUserId(null);
    } catch {
      toast.error(t.toast.saveFailed);
      setBusyUserId(null);
    }
  }

  async function removeMember(userId: string, username: string) {
    if (!window.confirm(`${copy.team.remove} ${username}?`)) {
      return;
    }

    setBusyUserId(userId);

    try {
      const response = await fetch(
        `/api/companies/${companyId}/members?userId=${encodeURIComponent(userId)}`,
        { method: "DELETE" },
      );

      const data = (await response.json().catch(() => ({}))) as
        | CompanyDetail
        | { error?: string };

      if (!response.ok || !("company" in data)) {
        toast.error(
          "error" in data && data.error ? data.error : t.toast.saveFailed,
        );
        setBusyUserId(null);
        return;
      }

      setDetail(data as CompanyDetail);
      toast.success(t.toast.memberRemoved);
      setBusyUserId(null);
    } catch {
      toast.error(t.toast.saveFailed);
      setBusyUserId(null);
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

  return (
    <PageShell>
      <Link
        href={`/app/companies/${company.id}`}
        className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        {t.profile.backToCompany}
      </Link>

      <header className="mb-6 mt-5">
        <p className="eyebrow">
          {company.kind === "brand" ? copy.typeBrand : copy.typeAgency} ·{" "}
          {copy.team.eyebrow}
        </p>
        <div className="mt-3 flex items-center gap-3">
          <span className="icon-chip">
            <UsersIcon className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h1 className="text-[1.85rem] font-light leading-tight tracking-[-0.03em] text-ink sm:text-[2.15rem]">
              {company.name} · {copy.team.title}
            </h1>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
              {copy.team.lead}
            </p>
          </div>
        </div>
      </header>

      {isAdmin ? (
        <section className="card mb-5 p-6 sm:p-7">
          <h2 className="section-title">
            {copy.team.addTitle}
          </h2>
          <p className="mt-1 text-[12.5px] text-ink-soft">
            {copy.team.addLead}
          </p>

          <form
            onSubmit={handleAdd}
            className="mt-4 flex flex-col gap-2 sm:flex-row"
          >
            <input
              className="field sm:flex-1"
              value={identifier}
              type="email"
              placeholder="name@company.vn"
              aria-label={copy.team.identity}
              onChange={(event) => setIdentifier(event.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={adding || !identifier.trim()}
            >
              <PlusIcon className="h-4 w-4" />
              {adding ? copy.team.adding : copy.team.add}
            </button>
          </form>
        </section>
      ) : (
        <p className="alert mb-5 border border-line bg-cream text-ink-soft">
          <ShieldIcon className="h-4 w-4 shrink-0 text-sage" />
          {copy.team.onlyAdmins}
        </p>
      )}

      {isAdmin && company.kind === "brand" ? (
        <JoinRequestsSection companyId={company.id} onChanged={() => void load()} />
      ) : null}

      <section className="card p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="section-title">
            {copy.sections.team}
          </h2>
          <span className="text-[12px] text-ink-faint">
            {members.length} {copy.team.total}
          </span>
        </div>

        <ul className="mt-4 divide-y divide-line">
          {members.map((member) => (
            <li
              key={member.userId}
              className="flex flex-wrap items-center gap-3 py-3.5 first:pt-0 last:pb-0"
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
                  {member.email || "—"}
                </p>
              </div>

              {isAdmin ? (
                <>
                  <select
                    className="field max-w-[140px] py-2 text-[12.5px]"
                    value={member.role}
                    aria-label={`Role for ${member.username}`}
                    disabled={busyUserId === member.userId}
                    onChange={(event) =>
                      changeRole(
                        member.userId,
                        event.target.value as CompanyMemberRole,
                      )
                    }
                  >
                    <option value="member">{copy.member}</option>
                    <option value="admin">{copy.admin}</option>
                  </select>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`${copy.team.remove} ${member.username}`}
                    disabled={busyUserId === member.userId}
                    onClick={() => removeMember(member.userId, member.username)}
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <span className="tag">
                  {member.role === "admin" ? copy.admin : copy.member}
                </span>
              )}
            </li>
          ))}
        </ul>

        {!members.length ? (
          <p className="mt-4 text-[12.5px] text-ink-faint">
            {copy.team.noMembers}
          </p>
        ) : null}
      </section>
    </PageShell>
  );
}
