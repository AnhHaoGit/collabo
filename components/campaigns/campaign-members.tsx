"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "react-toastify";
import { Avatar } from "@/components/avatar";
import {
  ArrowLeftIcon,
  CheckIcon,
  ClockIcon,
  PlusIcon,
  SearchIcon,
  ShieldIcon,
  TrashIcon,
  UsersIcon,
} from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import { Tabs } from "@/components/tabs";
import { PartnerInvites } from "@/components/campaigns/partner-invites";
import { EmptyState, PageShell } from "@/components/ui";
import { Modal, StatusBadge, readError } from "@/components/campaigns/controls";
import {
  APPLICATION_STATUS_LABEL,
  CAMPAIGN_ROLE_META,
  ORIGIN_LABEL,
  formatDate,
  type ActivityEntry,
  type ApplicationStatus,
  type CampaignApplicationView,
  type CampaignMemberView,
  type CampaignRole,
  type CampaignSummaryCard,
  type PersonRef,
} from "@/lib/campaign-types";
import { formatMoney } from "@/lib/money";
import { CREATOR_FEE_TEXT } from "@/lib/plans";

type Snapshot = {
  campaign: CampaignSummaryCard;
  createdBy: string;
  members: CampaignMemberView[];
  candidates: (PersonRef & { email: string })[];
  lockedAgencyId: string | null;
  myRole: CampaignRole | null;
  activity: ActivityEntry[];
};

const APP_FILTERS: (ApplicationStatus | "all")[] = ["pending", "approved", "rejected", "all"];

function profileHref(person: PersonRef): string {
  return person.role === "kol" ? `/app/search/kol/${person.id}` : `/app/search/staff/${person.id}`;
}

/** Outside the dashboard the page has its own shell; inside, it is just the content. */
function Frame({ embedded, children }: { embedded?: boolean; children: ReactNode }) {
  return embedded ? <div className="min-w-0">{children}</div> : <PageShell>{children}</PageShell>;
}

export function CampaignMembers({ campaignId, embedded = false, onChanged }: { campaignId: string; embedded?: boolean; onChanged?: () => void }) {
  const { t } = usePreferences();
  const [data, setData] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("members");
  /* Chat notices link straight to ?tab=applications or ?tab=invites. */
  useEffect(() => {
    async function run() {
      const wanted = new URLSearchParams(window.location.search).get("tab");
      if (wanted) setTab(wanted);
    }
    void run();
  }, []);
  const [busyUser, setBusyUser] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<CampaignMemberView | null>(null);

  const [appFilter, setAppFilter] = useState<ApplicationStatus | "all">("pending");
  const [applications, setApplications] = useState<CampaignApplicationView[] | null>(null);
  const [appsLoading, setAppsLoading] = useState(false);
  const [decline, setDecline] = useState<CampaignApplicationView | null>(null);
  const [reason, setReason] = useState("");
  const [deciding, setDeciding] = useState<string | null>(null);

  const [picked, setPicked] = useState<string[]>([]);
  const [inviteQuery, setInviteQuery] = useState("");
  const [inviting, setInviting] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/campaigns/${campaignId}/members`, { cache: "no-store" });
      if (!response.ok) throw new Error(await readError(response, t.toast.loadFailed));
      setData((await response.json()) as Snapshot);
      setError(null);
      setLoading(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.toast.loadFailed);
      setLoading(false);
    }
  }, [campaignId, t.toast.loadFailed]);

  useEffect(() => {
    async function run() {
      await load();
    }
    void run();
  }, [load]);

  const isLead = data?.myRole === "lead";

  const loadApplications = useCallback(async () => {
    async function run() {
      setAppsLoading(true);
      try {
        const response = await fetch(`/api/campaigns/${campaignId}/applications?status=${appFilter}`, { cache: "no-store" });
        if (!response.ok) throw new Error(await readError(response, t.toast.loadFailed));
        const body = (await response.json()) as { applications: CampaignApplicationView[] };
        setApplications(body.applications);
        setAppsLoading(false);
      } catch (cause) {
        toast.error(cause instanceof Error ? cause.message : t.toast.loadFailed);
        setAppsLoading(false);
      }
    }
    await run();
  }, [campaignId, appFilter, t.toast.loadFailed]);

  useEffect(() => {
    if (!isLead || tab !== "applications") return;
    async function run() {
      await loadApplications();
    }
    void run();
  }, [isLead, tab, loadApplications]);

  const candidates = useMemo(() => {
    const q = inviteQuery.trim().toLowerCase();
    return (data?.candidates ?? []).filter((person) => !q || person.username.toLowerCase().includes(q) || person.email.toLowerCase().includes(q));
  }, [data?.candidates, inviteQuery]);

  async function send(method: "PATCH" | "DELETE" | "POST", body?: unknown, query = "") {
    const response = await fetch(`/api/campaigns/${campaignId}/members${query}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) {
      toast.error(await readError(response, t.toast.saveFailed));
      return false;
    }
    setData((await response.json()) as Snapshot);
    onChanged?.();
    return true;
  }

  async function changeRole(member: CampaignMemberView, role: CampaignRole) {
    setBusyUser(member.user.id);
    if (await send("PATCH", { userId: member.user.id, role })) {
      toast.success(`${member.user.username} is now ${CAMPAIGN_ROLE_META[role].label}.`);
    }
    setBusyUser(null);
  }

  async function remove(member: CampaignMemberView) {
    setBusyUser(member.user.id);
    if (await send("DELETE", undefined, `?userId=${encodeURIComponent(member.user.id)}`)) {
      toast.success(`${member.user.username} was removed.`);
    }
    setRemoveTarget(null);
    setBusyUser(null);
  }

  async function invite() {
    if (!picked.length) return;
    setInviting(true);
    if (await send("POST", { userIds: picked })) {
      toast.success(picked.length === 1 ? "Invitation sent." : `${picked.length} invitations sent.`);
      setPicked([]);
      setTab("invites");
    }
    setInviting(false);
  }

  async function decide(application: CampaignApplicationView, approve: boolean, note = "") {
    setDeciding(application.id);
    const response = await fetch(`/api/campaigns/${campaignId}/applications`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applicationId: application.id, approve, reason: note }),
    });
    setDeciding(null);
    if (!response.ok) {
      toast.error(await readError(response, t.toast.saveFailed));
      await loadApplications();
      return;
    }
    toast.success(approve ? `${application.applicant.username} joined the campaign.` : "Application declined.");
    setDecline(null);
    setReason("");
    await Promise.all([loadApplications(), load()]);
    if (approve) onChanged?.();
  }

  if (loading) {
    return (
      <Frame embedded={embedded}>
        <div className="h-24 animate-pulse rounded-panel bg-white/50" />
        <div className="mt-5 h-96 animate-pulse rounded-panel bg-white/50" />
      </Frame>
    );
  }

  if (!data) {
    return (
      <Frame embedded={embedded}>
        <p role="alert" className="alert alert-error">{error ?? t.toast.loadFailed}</p>
        <Link href={`/app/campaigns/${campaignId}`} className="btn btn-secondary mt-4">Back to campaign</Link>
      </Frame>
    );
  }

  const leadCount = data.members.filter((member) => member.role === "lead").length;
  const tabs = [
    { id: "members", label: "Members", count: data.members.length },
    ...(isLead
      ? [
          { id: "applications", label: "Applications", count: data.campaign.pendingCount || undefined },
          { id: "invite", label: "Invite brand team", count: data.candidates.length },
          { id: "invites", label: "Invitations" },
        ]
      : []),
  ];

  return (
    <Frame embedded={embedded}>
      {embedded ? null : (
        <>
      <Link href={`/app/campaigns/${campaignId}`} className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark">
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        Back to campaign
      </Link>

      <header className="mb-6 mt-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="icon-chip"><UsersIcon className="h-[18px] w-[18px]" /></span>
          <div className="min-w-0">
            <p className="eyebrow">{data.campaign.brand.name} · Campaign team</p>
            <h1 className="mt-1 truncate text-[1.7rem] font-light leading-tight tracking-[-0.03em] text-ink sm:text-[2rem]">{data.campaign.name}</h1>
          </div>
        </div>
        <StatusBadge status={data.campaign.status} />
      </header>
        </>
      )}

      <Tabs items={tabs} active={tab} onChange={setTab} />

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {tab === "members" ? (
            <section className="card p-5 sm:p-6">
              <ul className="divide-y divide-line">
                {data.members.map((member) => {
                  const canPromote = member.origin === "brand";
                  const protectedCreator = member.isCreator;
                  return (
                    <li key={member.user.id} className="flex flex-wrap items-center gap-3 py-3.5 first:pt-0 last:pb-0">
                      <Link href={profileHref(member.user)} className="flex min-w-0 flex-1 items-center gap-3">
                        <Avatar src={member.user.avatarUrl} name={member.user.username} size="sm" />
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-[13.5px] font-semibold text-ink">{member.user.username}</span>
                            {member.isCreator ? <span className="rounded-full bg-[#fef3c7] px-2 py-0.5 text-[10.5px] font-semibold text-[#b45309]">Owner</span> : null}
                          </span>
                          <span className="block truncate text-[11.5px] text-ink-faint">
                            {ORIGIN_LABEL[member.origin]}{member.company ? ` · ${member.company.name}` : ""} · joined {formatDate(member.joinedAt)}
                          </span>
                        </span>
                      </Link>

                      {isLead ? (
                        <div className="flex items-center gap-2">
                          <select
                            className="field w-auto py-2 text-[12.5px]"
                            value={member.role}
                            aria-label={`Role for ${member.user.username}`}
                            disabled={busyUser === member.user.id || protectedCreator}
                            title={protectedCreator ? "The owner always stays Campaign Lead." : undefined}
                            onChange={(event) => changeRole(member, event.target.value as CampaignRole)}
                          >
                            <option value="collaborator" disabled={member.role === "lead" && leadCount <= 1}>{CAMPAIGN_ROLE_META.collaborator.label}</option>
                            <option value="lead" disabled={!canPromote}>{CAMPAIGN_ROLE_META.lead.label}{canPromote ? "" : " (brand only)"}</option>
                          </select>
                          <button
                            type="button"
                            className="icon-button"
                            aria-label={`Remove ${member.user.username}`}
                            disabled={busyUser === member.user.id || protectedCreator}
                            onClick={() => setRemoveTarget(member)}
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <span className={`tag ${member.role === "lead" ? "border-sage text-sage-dark" : ""}`}>{CAMPAIGN_ROLE_META[member.role].label}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {tab === "applications" && isLead ? (
            <section>
              <div className="mb-3 flex flex-wrap gap-2">
                {APP_FILTERS.map((value) => (
                  <button key={value} type="button" className="chip" data-active={appFilter === value} aria-pressed={appFilter === value} onClick={() => setAppFilter(value)}>
                    {value === "all" ? "All" : APPLICATION_STATUS_LABEL[value]}
                  </button>
                ))}
              </div>
              <p className="mb-3 text-[12px] leading-relaxed text-ink-faint">{CREATOR_FEE_TEXT}</p>
              {appsLoading && !applications ? <div className="h-48 animate-pulse rounded-card bg-white/50" /> : null}
              {applications && !applications.length ? (
                <EmptyState icon={<ClockIcon className="h-[18px] w-[18px]" />} title="No applications here" description={appFilter === "pending" ? "New applications show up here for every Campaign Lead." : "Try another filter."} />
              ) : null}
              <ul className={`grid gap-3 ${appsLoading ? "opacity-60" : ""}`}>
                {(applications ?? []).map((application) => (
                  <li key={application.id} className="card p-5">
                    <div className="flex flex-wrap items-start gap-3">
                      <Link href={profileHref(application.applicant)} className="flex min-w-0 flex-1 items-center gap-3">
                        <Avatar src={application.applicant.avatarUrl} name={application.applicant.username} size="md" />
                        <span className="min-w-0">
                          <span className="block truncate text-[14px] font-semibold text-ink">{application.applicant.username}</span>
                          <span className="block truncate text-[12px] text-ink-faint">
                            {ORIGIN_LABEL[application.origin]}{application.company ? ` · ${application.company.name}` : ""}{application.applicant.headline ? ` · ${application.applicant.headline}` : ""}
                          </span>
                        </span>
                      </Link>
                      <span className="text-[11.5px] text-ink-faint">{formatDate(application.createdAt)}</span>
                    </div>
                    {application.message ? <p className="mt-3 line-clamp-3 whitespace-pre-line rounded-xl bg-cream px-3.5 py-3 text-[13px] leading-relaxed text-ink-soft">{application.message}</p> : null}
                    {application.proposedFee !== null || application.feeNegotiable ? (
                      <p className="mt-2 text-[12.5px] text-ink-soft">
                        Fee: <span className="font-semibold text-ink">{application.proposedFee !== null ? formatMoney(application.proposedFee, data.campaign.currency) : "Open to discuss"}</span>
                        {application.proposedFee !== null && application.feeNegotiable ? " · negotiable" : ""}
                      </p>
                    ) : null}
                    {application.answers.length ? (
                      <dl className="mt-3 grid gap-2">
                        {application.answers.map((answer) => (
                          <div key={answer.question}>
                            <dt className="text-[12px] font-medium text-ink">{answer.question}</dt>
                            <dd className="whitespace-pre-line text-[13px] text-ink-soft">{answer.answer}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : null}
                    <div className="mt-3">
                      <Link href={`/app/campaigns/${campaignId}/applications/${application.id}`} className="text-[12.5px] font-medium text-sage-dark underline-offset-2 hover:underline">
                        View full application & profile →
                      </Link>
                    </div>
                    {application.status === "pending" ? (
                      <div className="mt-4 flex flex-wrap justify-end gap-2">
                        <button type="button" className="btn btn-secondary btn-sm" disabled={deciding === application.id} onClick={() => { setDecline(application); setReason(""); }}>Decline</button>
                        <button type="button" className="btn btn-primary btn-sm" disabled={deciding === application.id} onClick={() => decide(application, true)}>
                          <CheckIcon className="h-3.5 w-3.5" /> {deciding === application.id ? "Saving…" : "Approve"}
                        </button>
                      </div>
                    ) : (
                      <p className="mt-3 text-[12px] text-ink-faint">
                        {APPLICATION_STATUS_LABEL[application.status]}{application.decidedAt ? ` · ${formatDate(application.decidedAt)}` : ""}{application.reason ? ` · ${application.reason}` : ""}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {tab === "invites" && isLead ? <PartnerInvites campaignId={campaignId} /> : null}

          {tab === "invite" && isLead ? (
            <section className="@container card p-5 sm:p-6">
              <h2 className="section-title">Invite people from {data.campaign.brand.name}</h2>
              <p className="mt-1 text-[12.5px] text-ink-soft">Only members of the brand can be invited. They join as Collaborators once they accept.</p>
              {data.candidates.length ? (
                <>
                  <div className="relative mt-4">
                    <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                    <input className="field pl-11" value={inviteQuery} onChange={(event) => setInviteQuery(event.target.value)} placeholder="Search your brand team" aria-label="Search your brand team" />
                  </div>
                  <ul className="mt-3 grid gap-2 @lg:grid-cols-2">
                    {candidates.map((person) => {
                      const on = picked.includes(person.id);
                      return (
                        <li key={person.id}>
                          <button
                            type="button"
                            aria-pressed={on}
                            onClick={() => setPicked(on ? picked.filter((id) => id !== person.id) : [...picked, person.id])}
                            className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors ${on ? "border-sage bg-mist" : "border-line bg-white hover:border-moss"}`}
                          >
                            <Avatar src={person.avatarUrl} name={person.username} size="sm" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-medium text-ink">{person.username}</span>
                              <span className="block truncate text-[11.5px] text-ink-faint">{person.email}</span>
                            </span>
                            <span className="step-dot" data-done={on}>{on ? <CheckIcon className="h-3 w-3" /> : null}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  {!candidates.length ? <p className="mt-3 text-[12.5px] text-ink-faint">Nobody matches.</p> : null}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <button type="button" className="text-[12px] font-medium text-sage-dark" onClick={() => setPicked(picked.length === candidates.length ? [] : candidates.map((person) => person.id))}>
                      {picked.length === candidates.length && candidates.length ? "Clear selection" : "Select all"}
                    </button>
                    <button type="button" className="btn btn-primary" disabled={!picked.length || inviting} onClick={invite}>
                      <PlusIcon className="h-4 w-4" /> {inviting ? "Sending…" : `Invite ${picked.length || ""} ${picked.length === 1 ? "person" : "people"}`.replace("  ", " ")}
                    </button>
                  </div>
                </>
              ) : (
                <p className="mt-4 text-[12.5px] text-ink-faint">Everyone in the brand is already in this campaign or has an invitation waiting. Invite people to the brand from its team page first.</p>
              )}
            </section>
          ) : null}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-6">
          <section className="card p-5">
            <h2 className="section-title">Campaign roles</h2>
            <p className="mt-1 text-[12px] text-ink-faint">Separate from Admin / Member on company profiles.</p>
            <ul className="mt-3 grid gap-3">
              {(["lead", "collaborator"] as CampaignRole[]).map((role) => (
                <li key={role} className="info-tile">
                  <p className="text-[13px] font-semibold text-ink">{CAMPAIGN_ROLE_META[role].label}</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">{CAMPAIGN_ROLE_META[role].hint}</p>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-ink-faint">
              <ShieldIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Only people of {data.campaign.brand.name} can be Campaign Leads. The owner always stays Lead, and there is always at least one.
            </p>
          </section>

          {data.activity.length ? (
            <section className="card p-5">
              <h2 className="section-title">Recent activity</h2>
              <ul className="mt-3 grid gap-2.5">
                {data.activity.slice(0, 12).map((entry, i) => (
                  <li key={`${entry.at}-${i}`} className="text-[12.5px] leading-relaxed text-ink-soft">
                    <span className="font-medium text-ink">{entry.actor}</span> {entry.text}
                    <span className="block text-[11px] text-ink-faint">{formatDate(entry.at)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>

      <Modal
        open={Boolean(decline)}
        onClose={() => setDecline(null)}
        title={`Decline ${decline?.applicant.username ?? ""}?`}
        description="The applicant sees the reason on the campaign page. Keep it short and kind."
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setDecline(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={deciding === decline?.id} onClick={() => decline && decide(decline, false, reason)}>
              {deciding === decline?.id ? "Saving…" : "Decline"}
            </button>
          </>
        }
      >
        <textarea className="field min-h-[100px]" maxLength={400} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Optional. E.g. We need creators with a beauty focus this time." aria-label="Reason" />
      </Modal>

      <Modal
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        size="sm"
        title={`Remove ${removeTarget?.user.username ?? ""}?`}
        description="They lose access to member-only details of this campaign."
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setRemoveTarget(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={busyUser === removeTarget?.user.id} onClick={() => removeTarget && remove(removeTarget)}>Remove</button>
          </>
        }
      />
    </Frame>
  );
}
