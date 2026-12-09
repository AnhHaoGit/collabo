"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Avatar } from "@/components/avatar";
import {
  ArrowLeftIcon,
  PlusIcon,
  ShieldIcon,
  TrashIcon,
  UsersIcon,
} from "@/components/icons";
import { PageShell } from "@/components/ui";
import type {
  CompanyDetail,
  CompanyMemberRole,
} from "@/lib/company-types";

export function CompanyTeamPage({ companyId }: { companyId: string }) {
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
          "error" in data && data.error
            ? data.error
            : "We couldn't load this company.",
        );
        setLoading(false);
        return;
      }

      setDetail(data as CompanyDetail);
      setError(null);
      setLoading(false);
    } catch {
      setError("Something went wrong. Please reload the page.");
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (adding || !identifier.trim()) {
      return;
    }

    setAdding(true);
    setError(null);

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
        setError(
          "error" in data && data.error
            ? data.error
            : "We couldn't add this member.",
        );
        setAdding(false);
        return;
      }

      setDetail(data as CompanyDetail);
      setIdentifier("");
      setAdding(false);
    } catch {
      setError("Something went wrong. Please try again.");
      setAdding(false);
    }
  }

  async function changeRole(userId: string, role: CompanyMemberRole) {
    setBusyUserId(userId);
    setError(null);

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
        setError(
          "error" in data && data.error
            ? data.error
            : "We couldn't change this role.",
        );
        setBusyUserId(null);
        return;
      }

      setDetail(data as CompanyDetail);
      setBusyUserId(null);
    } catch {
      setError("Something went wrong. Please try again.");
      setBusyUserId(null);
    }
  }

  async function removeMember(userId: string, username: string) {
    if (
      !window.confirm(`Remove ${username} from this company?`)
    ) {
      return;
    }

    setBusyUserId(userId);
    setError(null);

    try {
      const response = await fetch(
        `/api/companies/${companyId}/members?userId=${encodeURIComponent(userId)}`,
        { method: "DELETE" },
      );

      const data = (await response.json().catch(() => ({}))) as
        | CompanyDetail
        | { error?: string };

      if (!response.ok || !("company" in data)) {
        setError(
          "error" in data && data.error
            ? data.error
            : "We couldn't remove this member.",
        );
        setBusyUserId(null);
        return;
      }

      setDetail(data as CompanyDetail);
      setBusyUserId(null);
    } catch {
      setError("Something went wrong. Please try again.");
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
        href={`/app/companies/${company.id}`}
        className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        Back to {company.name}
      </Link>

      <header className="mt-5 mb-6">
        <p className="eyebrow">{company.kind === "brand" ? "Brand" : "Agency"} team</p>
        <div className="mt-3 flex items-center gap-3">
          <span className="icon-chip">
            <UsersIcon className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h1 className="text-[1.85rem] font-light leading-tight tracking-[-0.03em] text-ink sm:text-[2.15rem]">
              {company.name} team
            </h1>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
              Admins add staff, promote them or return them to members.
            </p>
          </div>
        </div>
      </header>

      {error ? (
        <p role="alert" className="alert alert-error mb-5">
          {error}
        </p>
      ) : null}

      {isAdmin ? (
        <section className="card mb-5 p-6 sm:p-7">
          <h2 className="text-[14.5px] font-medium text-ink">
            Add a team member
          </h2>
          <p className="mt-1 text-[12.5px] text-ink-soft">
            Enter the email or username of a member who already has a Collabo
            account.
          </p>

          <form
            onSubmit={handleAdd}
            className="mt-4 flex flex-col gap-2 sm:flex-row"
          >
            <input
              className="field sm:flex-1"
              value={identifier}
              placeholder="name@company.vn or username"
              aria-label="Email or username"
              onChange={(event) => setIdentifier(event.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={adding || !identifier.trim()}
            >
              <PlusIcon className="h-4 w-4" />
              {adding ? "Adding…" : "Add member"}
            </button>
          </form>
        </section>
      ) : (
        <p className="alert mb-5 border border-line bg-cream text-ink-soft">
          <ShieldIcon className="h-4 w-4 shrink-0 text-sage" />
          Only company admins can add or change team members.
        </p>
      )}

      <section className="card p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[14.5px] font-medium text-ink">Members</h2>
          <span className="text-[12px] text-ink-faint">
            {members.length} in total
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
                <p className="truncate text-[13px] font-medium text-ink">
                  {member.username}
                </p>
                <p className="truncate text-[11.5px] text-ink-faint">
                  {member.email || "No email"}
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
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Remove ${member.username}`}
                    disabled={busyUserId === member.userId}
                    onClick={() =>
                      removeMember(member.userId, member.username)
                    }
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <span className="tag">
                  {member.role === "admin" ? "Admin" : "Member"}
                </span>
              )}
            </li>
          ))}
        </ul>

        {!members.length ? (
          <p className="mt-4 text-[12.5px] text-ink-faint">
            No team members yet.
          </p>
        ) : null}
      </section>
    </PageShell>
  );
}
