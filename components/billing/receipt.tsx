"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { Brand } from "@/components/brand";
import { dayText } from "@/components/billing/shared";
import { api, errorText } from "@/components/planner/shared";
import { BILL_STATUS_META, type Invoice } from "@/lib/billing-types";
import { moneyText } from "@/lib/money";

/** A paid bill, ready to print or save as PDF. */
export function Receipt({ id }: { id: string }) {
  const [bill, setBill] = useState<Invoice | null>(null);
  const [failed, setFailed] = useState("");

  useEffect(() => {
    async function run() {
      try {
        setBill((await api<{ item: Invoice }>(`/api/billing/receipt/${id}`)).item);
      } catch (err) {
        setFailed(errorText(err));
      }
    }
    void run();
  }, [id]);

  if (failed) return <p role="alert" className="p-8 text-center text-[14px] text-ink">{failed}</p>;
  if (!bill) return null;

  const money = (value: number) => moneyText(value, bill.currency);
  const word = bill.kind === "creators" ? "Invoice" : "Receipt";
  const meta = BILL_STATUS_META[bill.status];
  const facts = [
    [`${word} number`, bill.number],
    ["Date", dayText(bill.createdAt)],
    ["Paid on", dayText(bill.paidAt)],
    ...(bill.campaign ? [["Campaign", bill.campaign.name]] : []),
  ];
  return (
    <main className="mx-auto max-w-[720px] px-5 py-10 print:py-0">
      <div className="flex items-center justify-between gap-4"><Brand compact /><button type="button" className="btn btn-secondary btn-sm print:hidden" onClick={() => window.print()}><Printer className="h-3.5 w-3.5" /> Print or save as PDF</button></div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[2rem] font-light tracking-[-0.03em] text-ink">{word}</h1>
        <span className="tone-pill" data-tone={meta.tone}>{meta.label}</span>
      </div>
      <p className="mt-1 text-[13.5px] text-ink-soft">{bill.title}</p>

      <div className="mt-6 grid gap-5 border-y border-line py-5 text-[13px] sm:grid-cols-2">
        <div><p className="text-[11.5px] text-ink-faint">From</p><p className="mt-0.5 font-semibold text-ink">Collabo</p><p className="text-ink-soft">Creator campaign platform</p></div>
        <div className="min-w-0"><p className="text-[11.5px] text-ink-faint">Billed to</p><p className="mt-0.5 break-words font-semibold text-ink">{bill.account.name}</p>{bill.payer ? <p className="break-words text-ink-soft">Paid by {bill.payer}</p> : null}</div>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-4 text-[13px] sm:grid-cols-4">
        {facts.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[11.5px] text-ink-faint">{label}</dt><dd className="mt-0.5 break-words font-medium text-ink">{value}</dd></div>)}
      </dl>

      <table className="mt-7 w-full text-left text-[13px]">
        <thead className="border-b border-line text-[11.5px] text-ink-faint"><tr><th className="w-8 py-2 font-normal">#</th><th className="py-2 font-normal">{bill.kind === "creators" ? "Creator" : "Item"}</th><th className="py-2 text-right font-normal">Amount</th></tr></thead>
        <tbody>
          {bill.lines.map((line, index) => (
            <tr key={`${line.label}-${index}`} className="break-inside-avoid border-b border-line/70 align-top">
              <td className="py-2.5 tabular-nums text-ink-faint">{index + 1}</td>
              <td className="py-2.5 pr-3"><span className="block break-words text-ink">{line.label}</span>{line.note ? <span className="text-[12px] text-ink-faint">{line.note}</span> : null}</td>
              <td className="py-2.5 text-right tabular-nums text-ink">{money(line.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 flex items-baseline justify-end gap-6"><span className="text-[13px] font-semibold text-ink">Total</span><span className="text-[1.4rem] font-semibold tabular-nums text-ink">{money(bill.amount)}</span></p>

      <p className="mt-10 text-[11.5px] leading-relaxed text-ink-faint">Test payment. No real money was charged, so this is not a tax invoice.</p>
    </main>
  );
}
