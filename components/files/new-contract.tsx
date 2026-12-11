"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { ArrowLeft, FileSignature } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { BrandLogo, Modal } from "@/components/campaigns/controls";
import { api, errorText } from "@/components/planner/shared";
import { DOC_LIMITS, PAIR_META, PARTY_LABEL, type PairType, type PartyKind } from "@/lib/doc-types";
import type { PersonRef } from "@/lib/campaign-types";

type SideOption = { kind: PartyKind; id: string; name: string; logoUrl: string; signers: PersonRef[] };
type Option = { pairType: PairType; mine: SideOption; other: SideOption };
type CampaignItem = { id: string; name: string; brand: string; status: string };

function SideLogo({ side }: { side: SideOption }) {
  return side.kind === "kol" ? <Avatar src={side.logoUrl} name={side.name} size="md" /> : <BrandLogo brand={{ id: side.id, name: side.name, logoUrl: side.logoUrl }} size="md" />;
}

/** Pick a campaign → who to contract with → who signs. Then opens the draft. */
export function NewContractModal({ open, onClose, campaignId: fixedCampaign }: { open: boolean; onClose: () => void; campaignId?: string }) {
  const router = useRouter();
  const [campaigns, setCampaigns] = useState<CampaignItem[] | null>(null);
  const [campaignId, setCampaignId] = useState(fixedCampaign ?? "");
  const [options, setOptions] = useState<Option[] | null>(null);
  const [choice, setChoice] = useState<number | null>(null);
  const [mySigner, setMySigner] = useState("");
  const [otherSigner, setOtherSigner] = useState("");
  const [title, setTitle] = useState("");
  const [blank, setBlank] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || fixedCampaign) return;
    let active = true;
    async function run() {
      try {
        const data = await api<{ campaigns: CampaignItem[] }>("/api/documents/contract-options");
        if (active) setCampaigns(data.campaigns);
      } catch (error) {
        toast.error(errorText(error, "Could not load your campaigns."));
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [open, fixedCampaign]);

  useEffect(() => {
    if (!open || !campaignId) return;
    let active = true;
    async function run() {
      setOptions(null);
      setChoice(null);
      try {
        const data = await api<{ options: Option[] }>(`/api/documents/contract-options?campaignId=${campaignId}`);
        if (active) setOptions(data.options);
      } catch (error) {
        toast.error(errorText(error));
        if (active) setOptions([]);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [open, campaignId]);

  const grouped = useMemo(() => {
    const map = new Map<PairType, { option: Option; index: number }[]>();
    (options ?? []).forEach((option, index) => {
      const list = map.get(option.pairType) ?? [];
      list.push({ option, index });
      map.set(option.pairType, list);
    });
    return [...map.entries()];
  }, [options]);

  const picked = choice === null ? null : (options?.[choice] ?? null);

  function pick(index: number) {
    const option = options?.[index];
    if (!option) return;
    setChoice(index);
    setMySigner(option.mine.signers[0]?.id ?? "");
    setOtherSigner(option.other.signers[0]?.id ?? "");
  }

  async function create() {
    if (!picked) {
      toast.error("Pick who the contract is with.");
      return;
    }
    if (picked.mine.kind !== "kol" && !mySigner) {
      toast.error("Pick who signs for your side.");
      return;
    }
    if (picked.other.kind !== "kol" && !otherSigner) {
      toast.error(`Pick who signs for ${picked.other.name}.`);
      return;
    }
    if (title.length > DOC_LIMITS.title) {
      toast.error(`Keep the name under ${DOC_LIMITS.title} characters.`);
      return;
    }
    setBusy(true);
    try {
      const data = await api<{ id: string }>("/api/documents", {
        method: "POST",
        json: { kind: "contract", campaignId, pairType: picked.pairType, otherId: picked.other.id, mySignerId: mySigner, otherSignerId: otherSigner, title: title.trim(), blank },
      });
      toast.success("Draft created. The other side can edit it with you.");
      router.push(`/app/files/${data.id}`);
    } catch (error) {
      toast.error(errorText(error));
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => (busy ? undefined : onClose())}
      title="New contract"
      description="Contracts belong to a campaign. Only the two sides can see them, and they count once both signers sign."
      icon={<FileSignature className="h-[18px] w-[18px]" />}
      size="lg"
      footer={
        <>
          {picked ? (
            <button type="button" className="btn btn-secondary mr-auto" disabled={busy} onClick={() => setChoice(null)}>
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
          ) : null}
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={busy || !picked} onClick={create}>{busy ? "Creating…" : "Create draft"}</button>
        </>
      }
    >
      {!fixedCampaign ? (
        <label className="block">
          <span className="field-label">Campaign</span>
          <select className="field" value={campaignId} onChange={(event) => setCampaignId(event.target.value)} disabled={!campaigns || busy}>
            <option value="">{campaigns ? (campaigns.length ? "Pick a campaign" : "You are not in any running campaign") : "Loading…"}</option>
            {(campaigns ?? []).map((item) => (
              <option key={item.id} value={item.id}>{item.name} · {item.brand}</option>
            ))}
          </select>
        </label>
      ) : null}

      {campaignId && !picked ? (
        <div className={fixedCampaign ? "" : "mt-5"}>
          {options === null ? <div className="h-40 animate-pulse rounded-2xl bg-cream" /> : null}
          {options && !options.length ? (
            <p className="rounded-2xl border border-dashed border-line bg-cream/60 px-4 py-6 text-center text-[13px] text-ink-soft">
              Nobody to contract with yet. Contracts need the other side in the campaign: a KOL / KOC, the partner agency or the brand team.
            </p>
          ) : null}
          {grouped.map(([pairType, list]) => (
            <div key={pairType} className="mt-4 first:mt-0">
              <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-faint">{PAIR_META[pairType].label}</p>
              <p className="text-[12px] text-ink-soft">{PAIR_META[pairType].hint}</p>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {list.map(({ option, index }) => (
                  <li key={`${option.other.id}-${index}`}>
                    <button type="button" className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white/80 px-3.5 py-3 text-left transition-colors hover:border-moss" onClick={() => pick(index)}>
                      <SideLogo side={option.other} />
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-semibold text-ink">{option.other.name}</span>
                        <span className="block truncate text-[11.5px] text-ink-faint">{PARTY_LABEL[option.other.kind]} · you sign as {option.mine.name}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}

      {picked ? (
        <div className={fixedCampaign ? "grid gap-4" : "mt-5 grid gap-4"}>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { side: picked.mine, value: mySigner, set: setMySigner, label: "Your side" },
              { side: picked.other, value: otherSigner, set: setOtherSigner, label: "Other side" },
            ].map(({ side, value, set, label }) => (
              <div key={label} className="rounded-2xl border border-line bg-cream/50 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">{label} · {PARTY_LABEL[side.kind]}</p>
                <div className="mt-2 flex items-center gap-2.5">
                  <SideLogo side={side} />
                  <p className="min-w-0 truncate text-[14px] font-semibold text-ink">{side.name}</p>
                </div>
                {side.kind === "kol" ? (
                  <p className="mt-3 text-[12px] text-ink-soft">Signs for themselves.</p>
                ) : (
                  <label className="mt-3 block">
                    <span className="field-label text-[12px]">Signer</span>
                    <select className="field" value={value} onChange={(event) => set(event.target.value)}>
                      <option value="">Pick a signer</option>
                      {side.signers.map((person) => (
                        <option key={person.id} value={person.id}>{person.username}</option>
                      ))}
                    </select>
                    <span className="mt-1 block text-[11px] text-ink-faint">People of {side.name} who are in this campaign. It can be changed later.</span>
                  </label>
                )}
              </div>
            ))}
          </div>
          <label className="block">
            <span className="field-label"><span>Contract name</span><span className="field-optional">optional</span></span>
            <input className="field" maxLength={DOC_LIMITS.title} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={`${picked.mine.name} × ${picked.other.name}`} />
          </label>
          <div className="seg-group">
            <button type="button" className="seg" data-active={!blank} onClick={() => setBlank(false)}>Booking template</button>
            <button type="button" className="seg" data-active={blank} onClick={() => setBlank(true)}>Blank text</button>
          </div>
          <p className="-mt-2 text-[12px] text-ink-soft">
            {blank ? "Start with empty contract text. The Terms tab is always there." : "Scope, fee, payments, approvals, usage rights, exclusivity, cancellation and signatures — filled from the Terms tab."}
          </p>
        </div>
      ) : null}
    </Modal>
  );
}
