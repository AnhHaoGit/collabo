"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { ArrowLeft, CalendarRange, FilePlus2, FileSignature, LayoutDashboard, Lock, PenLine, Sheet, Users } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { BrandLogo, StatusBadge } from "@/components/campaigns/controls";
import { api, errorText } from "@/components/planner/shared";
import { FileCard, createFile } from "@/components/files/files-hub";
import { NewContractModal } from "@/components/files/new-contract";
import { ContractPill, KindIcon, timeAgo } from "@/components/files/shared";
import { PageShell } from "@/components/ui";
import { CAMPAIGN_ROLE_META, ORIGIN_LABEL, formatDate, type CampaignRole, type CampaignStatus, type CompanyRef, type MemberOrigin, type PersonRef } from "@/lib/campaign-types";
import { PAIR_META, type DocumentSummary } from "@/lib/doc-types";

type Dashboard = {
  campaign: { id: string; name: string; status: CampaignStatus; brand: CompanyRef; agency: CompanyRef | null; startDate: string; endDate: string };
  me: { role: CampaignRole; origin: MemberOrigin; canContract: boolean };
  members: { person: PersonRef; role: CampaignRole; origin: MemberOrigin }[];
  contracts: DocumentSummary[];
  documents: DocumentSummary[];
  stats: { signed: number; waiting: number; drafts: number; mine: number };
};

export function CampaignDashboard({ campaignId }: { campaignId: string }) {
  const router = useRouter();
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [contractOpen, setContractOpen] = useState(false);
  const [creating, setCreating] = useState<"doc" | "sheet" | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<Dashboard>(`/api/campaigns/${campaignId}/dashboard`));
    } catch (err) {
      setError(errorText(err, "Could not open the dashboard."));
    }
  }, [campaignId]);

  useEffect(() => {
    async function run() {
      await load();
    }
    void run();
  }, [load]);

  async function create(kind: "doc" | "sheet") {
    setCreating(kind);
    try {
      const result = await createFile(kind, kind === "doc" ? "brief" : "content-plan", { campaignId });
      toast.success(kind === "doc" ? "Doc created and posted here." : "Sheet created and posted here.");
      router.push(`/app/files/${result.id}`);
    } catch (err) {
      toast.error(errorText(err));
      setCreating(null);
    }
  }

  if (error) {
    return (
      <PageShell>
        <Link href={`/app/campaigns/${campaignId}`} className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft hover:text-sage-dark">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to campaign
        </Link>
        <div className="mx-auto mt-8 max-w-md rounded-panel border border-line bg-white/70 px-6 py-12 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-mist text-sage-dark"><Lock className="h-5 w-5" /></span>
          <p className="mt-4 text-[14px] font-semibold text-ink">{error}</p>
        </div>
      </PageShell>
    );
  }

  if (!data) {
    return (
      <PageShell>
        <div className="h-32 animate-pulse rounded-panel bg-white/50" />
        <div className="mt-5 grid gap-4 sm:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-24 animate-pulse rounded-card bg-white/50" />)}</div>
      </PageShell>
    );
  }

  const { campaign, stats } = data;
  const tiles = [
    { label: "Signed contracts", value: stats.signed, icon: <FileSignature className="h-4 w-4" />, tone: "ok" },
    { label: "Waiting for signatures", value: stats.waiting, icon: <PenLine className="h-4 w-4" />, tone: "warn" },
    { label: "Need your signature", value: stats.mine, icon: <PenLine className="h-4 w-4" />, tone: stats.mine ? "danger" : "muted" },
    { label: "Shared docs & sheets", value: data.documents.length, icon: <FilePlus2 className="h-4 w-4" />, tone: "info" },
  ];

  return (
    <PageShell>
      <Link href={`/app/campaigns/${campaign.id}`} className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to campaign
      </Link>

      <header className="mt-5 flex items-start gap-4">
        <BrandLogo brand={campaign.brand} size="md" />
        <div className="min-w-0 flex-1">
          <p className="eyebrow flex items-center gap-1.5"><LayoutDashboard className="h-3.5 w-3.5" /> Campaign dashboard</p>
          <h1 className="mt-1 break-words text-[1.6rem] font-light leading-tight tracking-[-0.03em] text-ink sm:text-[2rem]">{campaign.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-ink-soft">
            <span>{campaign.brand.name}</span>
            {campaign.agency ? <span>· with {campaign.agency.name}</span> : null}
            {campaign.startDate ? (
              <span className="inline-flex items-center gap-1"><CalendarRange className="h-3.5 w-3.5" /> {formatDate(campaign.startDate)} – {formatDate(campaign.endDate)}</span>
            ) : null}
          </p>
          <div className="mt-2.5"><StatusBadge status={campaign.status} /></div>
        </div>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="card p-4">
            <span className="tone-pill !p-1.5" data-tone={tile.tone}>{tile.icon}</span>
            <p className="mt-3 text-[1.6rem] font-semibold leading-none text-ink">{tile.value}</p>
            <p className="mt-1 text-[12px] text-ink-soft">{tile.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          <section className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="section-title">Contracts</h2>
                <p className="mt-1 flex items-center gap-1.5 text-[12px] text-ink-soft"><Lock className="h-3 w-3" /> You only see contracts your side is part of.</p>
              </div>
              {data.me.canContract ? (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setContractOpen(true)}>
                  <FileSignature className="h-3.5 w-3.5" /> New contract
                </button>
              ) : null}
            </div>
            {data.contracts.length ? (
              <ul className="mt-4 grid gap-2">
                {data.contracts.map((file) => (
                  <li key={file.id}>
                    <Link href={`/app/files/${file.id}`} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3 transition-colors hover:border-moss">
                      <KindIcon kind="contract" size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold text-ink">{file.title}</span>
                        <span className="block truncate text-[11.5px] text-ink-faint">{file.pairType ? PAIR_META[file.pairType].label : "Contract"} · edited {timeAgo(file.updatedAt)}</span>
                      </span>
                      {file.needsMySignature ? <span className="tone-pill" data-tone="danger">Your signature</span> : null}
                      {file.contractStatus ? <ContractPill status={file.contractStatus} /> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed border-line bg-cream/50 px-4 py-6 text-center text-[13px] text-ink-soft">
                {data.me.canContract ? "No contracts yet. Draft one with a creator, the agency or the brand team." : "No contracts for your side yet."}
              </p>
            )}
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="section-title">Docs &amp; sheets</h2>
                <p className="mt-1 text-[12px] text-ink-soft">Posted here for everyone in the campaign.</p>
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn btn-secondary btn-sm" disabled={Boolean(creating)} onClick={() => create("doc")}>
                  <FilePlus2 className="h-3.5 w-3.5" /> {creating === "doc" ? "Creating…" : "Brief"}
                </button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={Boolean(creating)} onClick={() => create("sheet")}>
                  <Sheet className="h-3.5 w-3.5" /> {creating === "sheet" ? "Creating…" : "Schedule"}
                </button>
              </div>
            </div>
            {data.documents.length ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                {data.documents.map((file) => <FileCard key={file.id} file={file} />)}
              </div>
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed border-line bg-cream/50 px-4 py-6 text-center text-[13px] text-ink-soft">
                Nothing posted yet. Create a brief or a schedule, or use <span className="font-semibold">Share → Post to a campaign</span> on any file.
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="card p-5">
            <h2 className="section-title flex items-center gap-2"><Users className="h-4 w-4" /> Team · {data.members.length}</h2>
            <ul className="mt-4 grid gap-2.5">
              {data.members.map((member) => (
                <li key={member.person.id} className="flex items-center gap-3">
                  <Avatar src={member.person.avatarUrl} name={member.person.username} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-ink">{member.person.username}</span>
                    <span className="block truncate text-[11.5px] text-ink-faint">{ORIGIN_LABEL[member.origin]} · {CAMPAIGN_ROLE_META[member.role].label}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section className="card-soft p-5 text-[12.5px] leading-relaxed text-ink-soft">
            <p className="font-semibold text-ink">How contracts work</p>
            <ol className="mt-2 list-decimal space-y-1 pl-4">
              <li>One side drafts. Both sides edit the terms together.</li>
              <li>Each side picks one signer. KOL / KOC sign for themselves.</li>
              <li>Send for signatures — signers get a chat message, an email and daily reminders.</li>
              <li>Once both sign, it locks and stays here for the two sides.</li>
            </ol>
          </section>
        </aside>
      </div>

      {contractOpen ? <NewContractModal open={contractOpen} onClose={() => setContractOpen(false)} campaignId={campaign.id} /> : null}
    </PageShell>
  );
}
