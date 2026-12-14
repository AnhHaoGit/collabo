"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { CalendarDays, Check, ExternalLink, Lightbulb, Wallet, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { BrandLogo, Modal, StatusBadge, readError } from "@/components/campaigns/controls";
import { ArrowLeftIcon, BuildingIcon, CampaignsIcon, UsersIcon } from "@/components/icons";
import { ProfileView } from "@/components/profile/profile-view";
import { PageShell } from "@/components/ui";
import {
  APPLICATION_STATUS_LABEL,
  CAMPAIGN_ROLE_META,
  ORIGIN_LABEL,
  formatDate,
  type ApplicationStatus,
  type CampaignApplicationView,
  type CampaignStatus,
  type CompanyRef,
  type MemberOrigin,
  type CampaignRole,
} from "@/lib/campaign-types";
import { formatMoney } from "@/lib/money";
import type { CompanyView } from "@/lib/company-types";
import { CREATOR_FEE_TEXT } from "@/lib/plans";

type HistoryItem = {
  id: string;
  name: string;
  brand: CompanyRef;
  status: CampaignStatus;
  role: CampaignRole;
  origin: MemberOrigin;
  joinedAt: string;
  hidden: boolean;
};

type ReviewData = {
  campaign: {
    id: string;
    name: string;
    brand: { id: string; name: string; logoUrl: string };
    lockedAgency: CompanyRef | null;
    currency: string;
    budgetFeeMin: number | null;
    budgetFeeMax: number | null;
  };
  application: CampaignApplicationView;
  history: HistoryItem[];
  agency: {
    company: CompanyView;
    applicantRole: "admin" | "member" | null;
    stillMember: boolean;
    campaigns: HistoryItem[];
  } | null;
};

const STATUS_TONE: Record<ApplicationStatus, string> = {
  pending: "bg-[#fef3c7] text-[#92400e]",
  approved: "bg-[#ecfdf5] text-[#047857]",
  rejected: "bg-[#fef2f2] text-[#b91c1c]",
  withdrawn: "bg-cream text-ink-faint",
  expired: "bg-cream text-ink-faint",
};

export function ApplicationReview({ campaignId, applicationId }: { campaignId: string; applicationId: string }) {
  const [data, setData] = useState<ReviewData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    const response = await fetch(`/api/campaigns/${campaignId}/applications/${applicationId}`, { cache: "no-store" }).catch(() => null);
    if (!response) return setError("Could not load the application.");
    if (!response.ok) return setError(await readError(response, "Could not load the application."));
    setData((await response.json()) as ReviewData);
  }, [campaignId, applicationId]);

  useEffect(() => {
    async function run() {
      await load();
    }
    void run();
  }, [load]);

  async function decide(approve: boolean) {
    if (!approve && reason.length > 400) {
      toast.error("Keep the reason under 400 characters.");
      return;
    }
    setBusy(true);
    const response = await fetch(`/api/campaigns/${campaignId}/applications`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applicationId, approve, reason: approve ? "" : reason }),
    });
    setBusy(false);
    if (!response.ok) {
      toast.error(await readError(response, "Could not answer the application."));
      await load();
      return;
    }
    toast.success(approve ? `${data?.application.applicant.username} joined the campaign.` : "Application declined.");
    setDeclineOpen(false);
    await load();
  }

  const back = (
    <Link href={`/app/campaigns/${campaignId}/members?tab=applications`} className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark">
      <ArrowLeftIcon className="h-3.5 w-3.5" /> Back to applications
    </Link>
  );

  if (error) {
    return (
      <PageShell>
        {back}
        <p role="alert" className="alert alert-error mt-5">{error}</p>
      </PageShell>
    );
  }

  if (!data) {
    return (
      <PageShell>
        <div className="h-64 animate-pulse rounded-panel bg-white/50" />
      </PageShell>
    );
  }

  const { application: app, campaign, history, agency } = data;
  const current = history.filter((item) => item.status === "recruiting" || item.status === "active");
  const past = history.filter((item) => !current.includes(item));
  const lockConflict =
    app.origin === "agency" && campaign.lockedAgency && app.company && campaign.lockedAgency.id !== app.company.id;

  return (
    <PageShell>
      {back}
      <header className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar src={app.applicant.avatarUrl} name={app.applicant.username} size="lg" />
          <div className="min-w-0">
            <p className="eyebrow">{campaign.name} · Application</p>
            <h1 className="mt-1 truncate text-[1.85rem] font-light leading-tight tracking-[-0.03em] text-ink">{app.applicant.username}</h1>
            <p className="mt-1 text-[13px] text-ink-soft">
              {ORIGIN_LABEL[app.origin]}
              {app.company ? ` · ${app.company.name}` : ""} · sent {formatDate(app.createdAt)}
            </p>
          </div>
        </div>
        <span className={`inline-flex rounded-full px-3 py-1.5 text-[12px] font-semibold ${STATUS_TONE[app.status]}`}>{APPLICATION_STATUS_LABEL[app.status]}</span>
      </header>

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <section className="card p-6 sm:p-7">
            <h2 className="section-title">Their pitch</h2>
            <p className="mt-3 whitespace-pre-line rounded-2xl bg-cream px-4 py-3 text-[13.5px] leading-relaxed text-ink-soft">{app.message || "No note."}</p>

            <div className="mt-4 grid gap-3 xl:grid-cols-2">
              <Fact icon={<Wallet className="h-4 w-4" />} label="Proposed fee">
                {app.proposedFee !== null ? formatMoney(app.proposedFee, campaign.currency) : app.feeNegotiable ? "Open to discuss" : "—"}
                {app.proposedFee !== null && app.feeNegotiable ? <span className="text-ink-faint"> · negotiable</span> : null}
                {campaign.budgetFeeMin || campaign.budgetFeeMax ? (
                  <span className="mt-0.5 block text-[11.5px] text-ink-faint">Your range {formatMoney(campaign.budgetFeeMin, campaign.currency)} – {formatMoney(campaign.budgetFeeMax, campaign.currency)}</span>
                ) : null}
              </Fact>
              <Fact icon={<CalendarDays className="h-4 w-4" />} label="Available from">
                {app.availableFrom ? formatDate(app.availableFrom) : "Any time"}
              </Fact>
            </div>

            {app.contentIdea ? (
              <div className="mt-4">
                <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-semibold text-ink"><Lightbulb className="h-3.5 w-3.5" /> Content idea</p>
                <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-ink-soft">{app.contentIdea}</p>
              </div>
            ) : null}

            {app.links.length ? (
              <div className="mt-4">
                <p className="mb-1.5 text-[12.5px] font-semibold text-ink">Work samples</p>
                <ul className="grid gap-1.5">
                  {app.links.map((link) => (
                    <li key={link}>
                      <a href={link} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1.5 truncate text-[13px] text-sage-dark hover:underline">
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{link}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {app.answers.length ? (
              <dl className="mt-5 grid gap-3 border-t border-line pt-4">
                {app.answers.map((answer) => (
                  <div key={answer.question}>
                    <dt className="text-[12.5px] font-semibold text-ink">{answer.question}</dt>
                    <dd className="mt-0.5 whitespace-pre-line text-[13.5px] text-ink-soft">{answer.answer}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </section>

          <section className="card p-6 sm:p-7">
            <h2 className="section-title flex items-center gap-2"><CampaignsIcon className="h-4 w-4" /> Other campaigns</h2>
            <p className="mt-1 text-[12.5px] text-ink-soft">
              {app.origin === "kol" ? "Where this creator is working now and has worked before on Collabo." : "Campaigns this person is or was part of."}
            </p>
            <HistoryList title="Now" items={current} empty="Not in any other running campaign." />
            <HistoryList title="Before" items={past} empty="No finished campaigns yet." />
          </section>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-6 xl:self-start">
          <section className="card p-6">
            <h2 className="section-title">Decision</h2>
            {lockConflict ? (
              <p className="mt-3 rounded-xl bg-[#fef2f2] px-3 py-2.5 text-[12.5px] text-[#b91c1c]">
                This campaign already works with {campaign.lockedAgency!.name}. Applications from other agencies can&apos;t be approved.
              </p>
            ) : null}
            {app.status === "pending" ? (
              <div className="mt-4 grid gap-2">
                <button type="button" className="btn btn-primary" disabled={busy || Boolean(lockConflict)} onClick={() => decide(true)}>
                  <Check className="h-4 w-4" /> {busy ? "Saving…" : "Approve"}
                </button>
                <button type="button" className="btn btn-secondary text-danger" disabled={busy} onClick={() => setDeclineOpen(true)}>
                  <X className="h-4 w-4" /> Decline
                </button>
                {app.origin === "kol" ? <p className="mt-1 text-[11.5px] leading-relaxed text-ink-faint">{CREATOR_FEE_TEXT}</p> : null}
                {app.origin === "agency" && !campaign.lockedAgency ? (
                  <p className="mt-1 text-[11.5px] leading-relaxed text-ink-faint">Approving makes {app.company?.name ?? "this agency"} the campaign&apos;s only partner agency.</p>
                ) : null}
              </div>
            ) : (
              <p className="mt-2 text-[12.5px] text-ink-soft">
                {APPLICATION_STATUS_LABEL[app.status]}{app.decidedAt ? ` · ${formatDate(app.decidedAt)}` : ""}{app.reason ? ` · ${app.reason}` : ""}
              </p>
            )}
          </section>

          {agency ? (
            <section className="card p-6">
              <h2 className="section-title flex items-center gap-2"><BuildingIcon className="h-4 w-4" /> Agency</h2>
              <Link href={`/app/search/agency/${agency.company.id}`} className="mt-4 flex items-center gap-3 rounded-2xl transition-opacity hover:opacity-85">
                <BrandLogo brand={{ id: agency.company.id, name: agency.company.name, logoUrl: agency.company.logoUrl }} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold text-ink">{agency.company.name}</p>
                  <p className="truncate text-[12px] text-ink-faint">{agency.company.tagline || "Agency"}</p>
                </div>
              </Link>
              <dl className="mt-4 grid gap-1.5 text-[12.5px]">
                <Row label="Their role">{agency.stillMember ? (agency.applicantRole === "admin" ? "Admin" : "Member") : "Left the agency"}</Row>
                <Row label="Team size"><span className="inline-flex items-center gap-1"><UsersIcon className="h-3.5 w-3.5" />{agency.company.memberCount}</span></Row>
                {agency.company.services.length ? <Row label="Services">{agency.company.services.slice(0, 3).join(", ")}</Row> : null}
                <Row label="Partner of">{agency.campaigns.length} campaign{agency.campaigns.length === 1 ? "" : "s"}</Row>
              </dl>
              {agency.campaigns.length ? (
                <ul className="mt-3 grid gap-1.5">
                  {agency.campaigns.slice(0, 5).map((item) => (
                    <li key={item.id} className="flex items-center gap-2 text-[12.5px]">
                      <span className="min-w-0 flex-1 truncate text-ink">{item.name}</span>
                      <span className="shrink-0 text-ink-faint">{item.brand.name}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}
        </aside>
      </div>

      <h2 className="mb-4 mt-10 text-[1.15rem] font-medium tracking-[-0.01em] text-ink">Full profile</h2>
      <ProfileView userId={app.applicant.id} embedded />

      <Modal
        open={declineOpen}
        onClose={() => (busy ? undefined : setDeclineOpen(false))}
        title={`Decline ${app.applicant.username}?`}
        description="They get a chat message. A short reason helps them."
        icon={<X className="h-[18px] w-[18px]" />}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setDeclineOpen(false)} disabled={busy}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={() => decide(false)} disabled={busy}>{busy ? "Declining…" : "Decline"}</button>
          </>
        }
      >
        <label className="block">
          <span className="field-label"><span>Reason</span><span className="field-optional">optional · {reason.length}/400</span></span>
          <textarea className="field min-h-[90px]" maxLength={400} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="The fee is above our budget…" />
        </label>
      </Modal>
    </PageShell>
  );
}

function Fact({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3">
      <span className="mt-0.5 text-sage">{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">{label}</p>
        <p className="mt-0.5 text-[13.5px] font-medium text-ink">{children}</p>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-faint">{label}</dt>
      <dd className="text-right text-ink">{children}</dd>
    </div>
  );
}

function HistoryList({ title, items, empty }: { title: string; items: HistoryItem[]; empty: string }) {
  return (
    <div className="mt-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">{title} · {items.length}</p>
      {items.length ? (
        <ul className="mt-2 grid gap-2">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white/70 px-3.5 py-2.5">
              <BrandLogo brand={item.brand} size="sm" />
              <div className="min-w-0 flex-1">
                {item.hidden ? (
                  <p className="truncate text-[13px] font-medium text-ink-faint">{item.name}</p>
                ) : (
                  <Link href={`/app/search/campaign/${item.id}`} className="block truncate text-[13px] font-semibold text-ink hover:text-sage-dark">{item.name}</Link>
                )}
                <p className="truncate text-[11.5px] text-ink-faint">
                  {item.brand.name} · {CAMPAIGN_ROLE_META[item.role].label} · joined {formatDate(item.joinedAt)}
                </p>
              </div>
              <StatusBadge status={item.status} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[12.5px] text-ink-faint">{empty}</p>
      )}
    </div>
  );
}
