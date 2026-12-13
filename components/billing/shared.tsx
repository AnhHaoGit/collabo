"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import type { BillLine } from "@/lib/billing-types";
import { moneyText } from "@/lib/money";

export const dayText = (iso: string) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");

export function ProBadge({ className = "" }: { className?: string }) {
  return <span className={`inline-flex shrink-0 items-center rounded-full bg-sage px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#ffffff] ${className}`}>Pro</span>;
}

/** While something is locked, looks again when the person comes back to the page, for example after paying in another tab. */
export function useUnlock(locked: boolean, load: () => Promise<void>) {
  useEffect(() => {
    if (!locked) return;
    const again = () => void load();
    window.addEventListener("focus", again);
    window.addEventListener("pageshow", again);
    return () => {
      window.removeEventListener("focus", again);
      window.removeEventListener("pageshow", again);
    };
  }, [locked, load]);
}

/** Takes the place of a part that needs Pro. */
export function ProLock({ title, text, className = "" }: { title: string; text: string; className?: string }) {
  return (
    <div className={`rounded-card border border-dashed border-sand/70 bg-white/55 px-6 py-8 text-center ${className}`}>
      <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-mist text-sage-dark"><Lock className="h-5 w-5" /></span>
      <p className="mt-3 flex items-center justify-center gap-2 text-[14px] font-semibold text-ink">{title} <ProBadge /></p>
      <p className="mx-auto mt-1 max-w-md text-[12.5px] leading-relaxed text-ink-soft">{text}</p>
      <Link href="/app/billing" className="btn btn-secondary btn-sm mt-4">See Pro</Link>
    </div>
  );
}

/** Stands where the email and phone will be. */
export function ContactHidden() {
  return <p className="flex items-start gap-2 text-[12.5px] leading-relaxed text-ink-soft"><Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Email and phone open once you work on a campaign together. Until then, use the chat.</p>;
}

/** What is being paid, line by line, with the total. */
export function BillLines({ lines, amount, currency }: { lines: BillLine[]; amount: number; currency: string }) {
  return (
    <dl className="text-[13px]">
      {lines.map((line) => (
        <div key={line.label} className="flex items-baseline justify-between gap-4 py-2"><dt className="min-w-0 text-ink-soft">{line.label}</dt><dd className="shrink-0 tabular-nums text-ink">{moneyText(line.amount, currency)}</dd></div>
      ))}
      <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-line pt-3"><dt className="font-semibold text-ink">Total</dt><dd className="shrink-0 text-[1.2rem] font-semibold tabular-nums text-ink">{moneyText(amount, currency)}</dd></div>
    </dl>
  );
}
