"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { Brand } from "@/components/brand";
import { BillLines, dayText } from "@/components/billing/shared";
import { api, errorText } from "@/components/planner/shared";
import { BILL_STATUS_META, type Bill } from "@/lib/billing-types";

export function Receipt({ id }: { id: string }) {
  const [bill, setBill] = useState<Bill | null>(null);
  const [failed, setFailed] = useState("");

  useEffect(() => {
    async function run() {
      try {
        setBill((await api<{ item: Bill }>(`/api/billing/receipt/${id}`)).item);
      } catch (err) {
        setFailed(errorText(err));
      }
    }
    void run();
  }, [id]);

  if (failed) return <p role="alert" className="p-8 text-center text-[14px] text-ink">{failed}</p>;
  if (!bill) return null;

  const facts = [
    ["Receipt", bill.number],
    ["Paid on", dayText(bill.paidAt)],
    ["Paid by", bill.account.name],
    ...(bill.campaign ? [["Campaign", bill.campaign.name]] : []),
    ["Status", BILL_STATUS_META[bill.status].label],
  ];
  return (
    <main className="mx-auto max-w-[620px] px-5 py-10 print:py-0">
      <div className="flex items-center justify-between gap-4"><Brand compact /><button type="button" className="btn btn-secondary btn-sm print:hidden" onClick={() => window.print()}><Printer className="h-3.5 w-3.5" /> Print or save as PDF</button></div>
      <h1 className="mt-8 text-[1.6rem] font-light tracking-[-0.03em] text-ink">{bill.title}</h1>
      <dl className="mt-5 grid grid-cols-2 gap-4 text-[13px]">
        {facts.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[11.5px] text-ink-faint">{label}</dt><dd className="mt-0.5 break-words font-medium text-ink">{value}</dd></div>)}
      </dl>
      <div className="mt-6 border-t border-line pt-3"><BillLines lines={bill.lines} amount={bill.amount} currency={bill.currency} /></div>
      <p className="mt-8 text-[11.5px] text-ink-faint">Test payment. No real money was charged, so this is not a tax invoice.</p>
    </main>
  );
}
