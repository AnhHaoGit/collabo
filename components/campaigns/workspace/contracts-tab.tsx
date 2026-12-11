"use client";

import Link from "next/link";
import { useState } from "react";
import { FileSignature, Lock } from "lucide-react";
import { NewContractModal } from "@/components/files/new-contract";
import { ContractPill, KindIcon, timeAgo } from "@/components/files/shared";
import { PAIR_META } from "@/lib/doc-types";
import { EmptyBox, SectionHead, type TabProps } from "@/components/campaigns/workspace/shared";

/** Contracts the viewer's side is part of. Other pairs' contracts never reach the browser. */
export function ContractsTab({ data }: TabProps) {
  const [open, setOpen] = useState(false);
  const { contracts, stats } = data;

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="min-w-0">
        <SectionHead title="Contracts" hint={<span className="inline-flex items-center gap-1.5"><Lock className="h-3.5 w-3.5" /> You only see contracts your side is part of.</span>}>
          {data.me.canContract ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><FileSignature className="h-3.5 w-3.5" /> New contract</button>
          ) : null}
        </SectionHead>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Signed", value: stats.signed, tone: "ok" },
            { label: "Waiting for signatures", value: stats.waiting, tone: "warn" },
            { label: "Need your signature", value: stats.mine, tone: stats.mine ? "danger" : "muted" },
            { label: "Drafts", value: stats.drafts, tone: "muted" },
          ].map((tile) => (
            <div key={tile.label} className="card p-4">
              <span className="tone-pill" data-tone={tile.tone}>{tile.value}</span>
              <p className="mt-2 text-[12px] text-ink-soft">{tile.label}</p>
            </div>
          ))}
        </div>
        <div className="mt-4">
          {contracts.length ? (
            <ul className="grid gap-2">
              {contracts.map((file) => (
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
            <EmptyBox icon={<FileSignature className="h-5 w-5" />} title="No contracts for your side yet" text={data.me.canContract ? "Draft one with a creator, the agency or the brand team." : "Contracts appear here once a side drafts one with you."} />
          )}
        </div>
      </section>
      <aside className="card-soft h-fit p-5 text-[12.5px] leading-relaxed text-ink-soft">
        <p className="font-semibold text-ink">How contracts work</p>
        <ol className="mt-2 list-decimal space-y-1 pl-4">
          <li>One side drafts. Both sides edit the terms together.</li>
          <li>Each side picks one signer. KOL / KOC sign for themselves.</li>
          <li>Send for signatures — signers get a chat message, an email and daily reminders.</li>
          <li>Once both sign, it locks and stays here for the two sides.</li>
        </ol>
      </aside>
      {open ? <NewContractModal open={open} onClose={() => setOpen(false)} campaignId={data.campaign.id} /> : null}
    </div>
  );
}
