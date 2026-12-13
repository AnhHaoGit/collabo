"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, CreditCard, FlaskConical } from "lucide-react";
import { BillLines } from "@/components/billing/shared";
import { api, errorText } from "@/components/planner/shared";
import { PageShell } from "@/components/ui";
import type { Bill } from "@/lib/billing-types";
import { moneyText } from "@/lib/money";

const CARDS = [
  { id: "works", label: "Test card that works", hint: "The payment goes through." },
  { id: "declined", label: "Test card that is declined", hint: "Shows what happens when a bank says no." },
] as const;

/** Collabo's practice checkout. It asks for no card number and moves no money. */
export function CheckoutPage({ id }: { id: string }) {
  const router = useRouter();
  const [bill, setBill] = useState<(Bill & { back: string }) | null>(null);
  const [failed, setFailed] = useState("");
  const [card, setCard] = useState<(typeof CARDS)[number]["id"]>("works");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function run() {
      try {
        setBill((await api<{ item: Bill & { back: string } }>(`/api/billing/checkout/${id}`)).item);
      } catch (err) {
        setFailed(errorText(err));
      }
    }
    void run();
  }, [id]);

  async function pay() {
    setBusy(true);
    setError("");
    try {
      const { item } = await api<{ item: { url: string } }>(`/api/billing/checkout/${id}`, { method: "POST", json: { card } });
      router.replace(item.url);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  const waiting = bill?.status === "open" || bill?.status === "due";

  return (
    <PageShell>
      <div className="mx-auto max-w-[460px]">
        <Link href={bill?.back ?? "/app/billing"} className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark"><ArrowLeft className="h-3.5 w-3.5" /> Go back without paying</Link>
        <h1 className="mt-4 text-[1.85rem] font-light leading-tight tracking-[-0.03em] text-ink">Checkout</h1>
        {failed ? <div role="alert" className="alert alert-error mt-5">{failed}</div> : !bill ? <div className="mt-5 h-72 animate-pulse rounded-card bg-white/50" /> : (
          <>
            <p className="mt-2 text-[13px] text-ink-soft">{bill.title} · {bill.account.name}</p>
            <div className="card mt-5 p-5"><BillLines lines={bill.lines} amount={bill.amount} currency={bill.currency} /></div>
            {waiting ? (
              <>
                <p className="mt-4 flex items-start gap-2.5 rounded-2xl bg-mist px-4 py-3 text-[12.5px] leading-relaxed text-ink"><FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-sage-dark" /> This is a practice payment. No real money moves, and you never need a real card.</p>
                <fieldset className="mt-4 grid gap-2">
                  <legend className="field-label mb-2">Pay with</legend>
                  {CARDS.map((item) => (
                    <label key={item.id} className={`flex cursor-pointer items-center gap-3 rounded-2xl border bg-white px-4 py-3 transition-colors ${card === item.id ? "border-sage" : "border-line hover:border-moss"}`}>
                      <input type="radio" name="card" className="accent-sage" checked={card === item.id} onChange={() => { setCard(item.id); setError(""); }} />
                      <span className="min-w-0 flex-1"><span className="block text-[13px] font-medium text-ink">{item.label}</span><span className="block text-[12px] text-ink-faint">{item.hint}</span></span>
                      <CreditCard className="h-4 w-4 shrink-0 text-ink-faint" />
                    </label>
                  ))}
                </fieldset>
                {error ? <div role="alert" className="alert alert-error mt-4">{error}</div> : null}
                <button type="button" className="btn btn-primary btn-block mt-5" disabled={busy} onClick={pay}>{busy ? "Paying…" : `Pay ${moneyText(bill.amount, bill.currency)}`}</button>
              </>
            ) : <p className="mt-4 text-[13px] text-ink-soft">This payment is already finished. <Link href={bill.back} className="font-semibold text-sage-dark hover:underline">Continue</Link></p>}
          </>
        )}
      </div>
    </PageShell>
  );
}
