/* Plans, fees and payments as the API returns them. Shared by API and UI. */

import type { PersonRef } from "@/lib/campaign-types";
import type { AccountKind, Interval } from "@/lib/plans";

/** "test" is Collabo's own practice checkout. Neither one ever moves real money. */
export type Provider = "test" | "stripe";

export type PaymentKind = "plan" | "payout" | "commission";
/** open: at the checkout. due: a fee nobody has paid yet. */
export type BillStatus = "open" | "due" | "paid" | "failed" | "cancelled" | "refunded";
export const BILL_STATUS_META: Record<BillStatus, { label: string; tone: string }> = {
  open: { label: "Not finished", tone: "muted" },
  due: { label: "To pay", tone: "warn" },
  paid: { label: "Paid", tone: "ok" },
  failed: { label: "Declined", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "muted" },
  refunded: { label: "Refunded", tone: "info" },
};

export type BillLine = { label: string; amount: number };

export type Bill = {
  id: string;
  number: string;
  kind: PaymentKind;
  title: string;
  lines: BillLine[];
  amount: number;
  currency: string;
  status: BillStatus;
  provider: Provider;
  account: { key: string; name: string };
  campaign: { id: string; name: string } | null;
  createdAt: string;
  paidAt: string;
  dueAt: string;
};

export type Usage = { label: string; used: number; limit: number | null };

export type BillingAccount = {
  key: string;
  kind: AccountKind;
  name: string;
  imageUrl: string;
  /** Company admins pay and cancel. Other members only look. */
  canManage: boolean;
  pro: boolean;
  interval: Interval | null;
  /** What the next renewal uses, when it differs. */
  nextInterval: Interval | null;
  since: string;
  endsAt: string;
  daysLeft: number;
  renews: boolean;
  /** The last automatic payment was declined. */
  failed: boolean;
  spotlight: boolean;
  usage: Usage[];
};

export type PayoutStatus = "held" | "released" | "returned";
export const PAYOUT_STATUS_META: Record<PayoutStatus, { label: string; tone: string; hint: string }> = {
  held: { label: "Held by Collabo", tone: "warn", hint: "Sent when the brand approves the content or releases the money." },
  released: { label: "Paid out", tone: "ok", hint: "Sent to the receiver." },
  returned: { label: "Returned", tone: "muted", hint: "The receiver gave it back. The brand got everything back, with the commission." },
};

export type PayoutRelease = "approval" | "manual";

export type Payout = {
  id: string;
  campaign: { id: string; name: string };
  payee: PersonRef | null;
  payer: PersonRef | null;
  /** What the receiver gets. */
  amount: number;
  /** Collabo's commission. null for people on the receiving side. */
  fee: number | null;
  currency: string;
  note: string;
  release: PayoutRelease;
  status: PayoutStatus;
  heldAt: string;
  closedAt: string;
  canRelease: boolean;
  canReturn: boolean;
};

export type BillingView = {
  provider: Provider;
  accounts: BillingAccount[];
  due: Bill[];
  history: Bill[];
  payouts: Payout[];
};
