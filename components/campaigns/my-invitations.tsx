"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "react-toastify";
import { MailOpen } from "lucide-react";
import { BrandLogo, readError } from "@/components/campaigns/controls";
import { answerCompanyInvite } from "@/components/company/company-invites";
import { OBJECTIVES, formatDate, labelOf, type CampaignInviteView } from "@/lib/campaign-types";
import { formatMoney } from "@/lib/money";
import type { CompanyInviteView } from "@/lib/company-types";

type Fact = [label: string, value: string];

async function list<T>(url: string): Promise<T[]> {
  const response = await fetch(url, { cache: "no-store" }).catch(() => null);
  return response?.ok ? ((await response.json()) as { invites: T[] }).invites : [];
}

function InviteCard({
  logo, kind, title, from, summary, message, facts, href, hrefLabel, busy, onAnswer,
}: {
  logo: ReactNode;
  kind: string;
  title: string;
  from: string;
  summary: string;
  message: string;
  facts: Fact[];
  href: string;
  hrefLabel: string;
  busy: boolean;
  onAnswer: (accept: boolean) => void;
}) {
  return (
    <li className="flex flex-col rounded-2xl border border-line bg-white/70 p-4">
      <div className="flex items-start gap-3">
        {logo}
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] text-ink-faint">{kind}</p>
          <p className="break-words text-[14.5px] font-semibold text-ink">{title}</p>
          <p className="text-[12px] text-ink-faint">{from}</p>
        </div>
      </div>
      {summary ? <p className="mt-3 line-clamp-3 text-[13px] leading-relaxed text-ink-soft">{summary}</p> : null}
      {message ? <p className="mt-3 line-clamp-4 whitespace-pre-line rounded-xl bg-cream px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink-soft">“{message}”</p> : null}
      <dl className="mt-3 grid gap-1.5 text-[12.5px]">
        {facts.filter(([, value]) => value).map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="shrink-0 text-ink-faint">{label}</dt>
            <dd className="min-w-0 break-words text-right text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
        <Link href={href} className="w-full pb-1 text-[12.5px] sm:mr-auto sm:w-auto sm:pb-0 font-medium text-sage-dark underline-offset-2 hover:underline">{hrefLabel}</Link>
        <button type="button" className="btn btn-secondary btn-sm flex-1 sm:flex-none" disabled={busy} onClick={() => onAnswer(false)}>Decline</button>
        <button type="button" className="btn btn-primary btn-sm flex-1 sm:flex-none" disabled={busy} onClick={() => onAnswer(true)}>{busy ? "Saving…" : "Accept"}</button>
      </div>
    </li>
  );
}

/** Brand, agency and campaign invitations waiting for the signed-in member. */
export function MyInvitations() {
  const [companies, setCompanies] = useState<CompanyInviteView[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignInviteView[]>([]);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    const [teams, work] = await Promise.all([
      list<CompanyInviteView>("/api/companies/invitations"),
      list<CampaignInviteView>("/api/campaigns/invitations"),
    ]);
    setCompanies(teams);
    setCampaigns(work);
  }, []);

  useEffect(() => {
    async function run() {
      await load();
    }
    void run();
  }, [load]);

  async function answerCampaign(invite: CampaignInviteView, accept: boolean) {
    const response = await fetch(`/api/campaigns/${invite.campaign.id}/invites/respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accept }),
    }).catch(() => null);
    if (!response?.ok) toast.error(response ? await readError(response, "Could not save your answer.") : "Could not save your answer.");
    else toast.success(accept ? "Welcome aboard! You joined the campaign." : "Invitation declined.");
  }

  /* Reload after every answer: joining one team can close other invitations. */
  async function answer(id: string, save: () => Promise<unknown>) {
    setBusy(id);
    await save();
    await load();
    setBusy("");
  }

  const total = companies.length + campaigns.length;
  if (!total) return null;

  return (
    <section className="card mt-8 p-6 sm:p-7">
      <h2 className="section-title flex items-center gap-2">
        <MailOpen className="h-4 w-4 text-sage" /> Invitations
        <span className="tag">{total}</span>
      </h2>
      <p className="mt-1 text-[12.5px] text-ink-soft">Nothing changes until you accept.</p>
      <ul className="mt-4 grid gap-3 lg:grid-cols-2">
        {companies.map((invite) => {
          const { company } = invite;
          return (
            <InviteCard
              key={invite.id}
              logo={<BrandLogo brand={company} />}
              kind={company.kind === "brand" ? "Join a brand team" : "Join an agency team"}
              title={company.name}
              from={`From ${invite.invitedBy.username} · ${formatDate(invite.createdAt)}`}
              summary={company.tagline || company.description}
              message={invite.message}
              facts={[
                ["Industries", company.industries.slice(0, 4).join(", ")],
                ["Services", company.services.slice(0, 4).join(", ")],
                ["Team on Collabo", `${company.memberCount} ${company.memberCount === 1 ? "person" : "people"}`],
                ["Founded", company.foundedYear ? String(company.foundedYear) : ""],
                ["Address", company.address],
                ["Website", company.website.replace(/^https?:\/\//, "").replace(/\/$/, "")],
              ]}
              href={`/app/companies/${company.id}`}
              hrefLabel="View full profile"
              busy={busy === invite.id}
              onAnswer={(accept) => answer(invite.id, () => answerCompanyInvite(invite, accept))}
            />
          );
        })}
        {campaigns.map((invite) => {
          const { campaign } = invite;
          return (
            <InviteCard
              key={invite.id}
              logo={<BrandLogo brand={campaign.brand} />}
              kind={`Campaign by ${campaign.brand.name}`}
              title={campaign.name || "Untitled campaign"}
              from={`From ${invite.invitedBy.username} · ${formatDate(invite.createdAt)}`}
              summary={campaign.headline}
              message={invite.message}
              facts={[
                ["Offered fee", invite.offeredFee !== null ? formatMoney(invite.offeredFee, invite.campaign.currency) : ""],
                ["Goal", campaign.objective ? labelOf(OBJECTIVES, campaign.objective) : ""],
                ["Products", campaign.products.join(", ")],
                ["Platforms", campaign.platforms.join(", ")],
                ["Dates", campaign.startDate ? `${formatDate(campaign.startDate)}${campaign.endDate ? ` – ${formatDate(campaign.endDate)}` : ""}` : ""],
                ["Campaign budget", campaign.budgetText],
                ["Joining for", invite.company?.name ?? ""],
              ]}
              href={`/app/campaigns/${campaign.id}`}
              hrefLabel="Read the full brief"
              busy={busy === invite.id}
              onAnswer={(accept) => answer(invite.id, () => answerCampaign(invite, accept))}
            />
          );
        })}
      </ul>
    </section>
  );
}
