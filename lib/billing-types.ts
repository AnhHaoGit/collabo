/* Plans and payments as the API returns them. Shared by API and UI. */

import type { PersonRef } from "@/lib/campaign-types";
import type { AccountKind, Interval } from "@/lib/plans";

/** "test" is Collabo's own practice checkout. Neither one ever moves real money. */
export type Provider = "test" | "stripe";

export type PaymentKind = "plan" | "payout" | "creators";
/** open: at the checkout. */
export type BillStatus = "open" | "paid" | "failed" | "cancelled" | "refunded";
export const BILL_STATUS_META: Record<BillStatus, { label: string; tone: string }> = {
  open: { label: "Not finished", tone: "muted" },
  paid: { label: "Paid", tone: "ok" },
  failed: { label: "Declined", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "muted" },
  refunded: { label: "Refunded", tone: "info" },
};

export type BillLine = { label: string; amount: number; note?: string };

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
  returned: { label: "Returned", tone: "muted", hint: "The receiver gave it back. The brand got everything back." },
};

export type PayoutRelease = "approval" | "manual";

export type Payout = {
  id: string;
  campaign: { id: string; name: string };
  payee: PersonRef | null;
  payer: PersonRef | null;
  /** What the receiver gets. */
  amount: number;
  /** true for people on the receiving side. */
  incoming: boolean;
  currency: string;
  note: string;
  release: PayoutRelease;
  status: PayoutStatus;
  heldAt: string;
  closedAt: string;
  canRelease: boolean;
  canReturn: boolean;
};

/** free: one of the first creators. owed: joined, not paid yet. */
export type CreatorFeeStatus = "free" | "owed" | "paid";
export const CREATOR_FEE_META: Record<CreatorFeeStatus, { label: string; tone: string }> = {
  free: { label: "Free", tone: "muted" },
  owed: { label: "To pay", tone: "warn" },
  paid: { label: "Paid", tone: "ok" },
};

/** What a campaign pays Collabo for its creators. */
export type CreatorFees = {
  fee: number;
  currency: string;
  /** How many creators cost nothing. */
  free: number;
  /** With this many unpaid creators nobody can be invited or approved. */
  limit: number;
  canPay: boolean;
  items: { creatorId: string; creator: PersonRef | null; place: number; amount: number; status: CreatorFeeStatus; joinedAt: string; left: boolean; billId: string }[];
  invoices: { id: string; number: string; creators: number; amount: number; currency: string; paidAt: string }[];
};

/** A paid bill with the people on it, for the printed invoice. */
export type Invoice = Bill & { payer: string };

export type BillingView = {
  provider: Provider;
  accounts: BillingAccount[];
  history: Bill[];
  payouts: Payout[];
};
