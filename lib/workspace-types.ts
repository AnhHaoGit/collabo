/* Campaign dashboard ("workspace"): shared planner items, media and proofs,
   creator deliverables and the activity log. Shared by API and UI. */

import type { CalendarEvent, NoteItem, TodoItem } from "@/lib/planner-types";
import type { CampaignRole, MemberOrigin, PersonRef } from "@/lib/campaign-types";

export const WORKSPACE_TABS = [
  "overview",
  "info",
  "members",
  "deliverables",
  "todos",
  "calendar",
  "notes",
  "files",
  "media",
  "contracts",
  "charts",
  "activity",
] as const;

export type WorkspaceTab = (typeof WORKSPACE_TABS)[number];

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

export type WorkspaceMember = {
  person: PersonRef;
  role: CampaignRole;
  origin: MemberOrigin;
};

/** Who made or changed a shared item, and what the viewer may do with it. */
export type Authorship = {
  author: PersonRef | null;
  canEdit: boolean;
};

export type SharedNote = NoteItem & Authorship;
export type SharedEvent = CalendarEvent & Authorship;
export type SharedTodo = TodoItem &
  Authorship & {
    assignee: PersonRef | null;
    doneBy: PersonRef | null;
  };

/* ------------------------------------------------------------------ */
/* Media, payments, proofs and uploaded files                          */
/* ------------------------------------------------------------------ */

export const ASSET_CATEGORIES = ["work", "payment", "proof", "file"] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export const ASSET_CATEGORY_META: Record<AssetCategory, { label: string; hint: string }> = {
  work: { label: "Work in progress", hint: "Behind the scenes, drafts, shoots and samples." },
  payment: { label: "Payments", hint: "Receipts, invoices and transfer slips. The receiver confirms each one." },
  proof: { label: "Confirmations", hint: "Signed delivery notes, screenshots of agreements and other evidence." },
  file: { label: "Uploaded files", hint: "PDFs, decks and other files." },
};

export type AssetKind = "image" | "video" | "file";

export type PaymentStatus = "pending" | "confirmed" | "disputed";

export const PAYMENT_STATUS_META: Record<PaymentStatus, { label: string; tone: string }> = {
  pending: { label: "Waiting for confirmation", tone: "warn" },
  confirmed: { label: "Received", tone: "ok" },
  disputed: { label: "Disputed", tone: "danger" },
};

export type PaymentInfo = {
  amount: number;
  currency: "VND" | "USD";
  paidOn: string;
  reference: string;
  payee: PersonRef | null;
  status: PaymentStatus;
  /** Who confirmed or disputed it, when, and why. */
  decidedBy: PersonRef | null;
  decidedAt: string;
  decisionNote: string;
};

export type CampaignAsset = {
  id: string;
  category: AssetCategory;
  kind: AssetKind;
  url: string;
  name: string;
  size: number;
  mime: string;
  caption: string;
  uploader: PersonRef | null;
  payment: PaymentInfo | null;
  /** More pages of the same receipt or proof. */
  extras: { kind: AssetKind; url: string; name: string; mime: string; size: number }[];
  createdAt: string;
  canDelete: boolean;
  /** Only the payee may confirm or dispute a payment. */
  canDecide: boolean;
};

/* ------------------------------------------------------------------ */
/* Creator deliverables                                                */
/* ------------------------------------------------------------------ */

export const DELIVERABLE_TYPES = [
  "Short video",
  "Long video",
  "Photo post",
  "Carousel",
  "Story",
  "Livestream",
  "Review",
  "Unboxing",
  "Blog post",
  "Other",
] as const;

export const DELIVERABLE_PLATFORMS = [
  "TikTok",
  "Instagram",
  "Facebook",
  "YouTube",
  "Threads",
  "X",
  "Shopee",
  "Lazada",
  "Website / blog",
  "Other",
] as const;

export type DeliverableStatus = "submitted" | "changes" | "approved" | "rejected" | "published";

export const DELIVERABLE_STATUS_META: Record<DeliverableStatus, { label: string; tone: string }> = {
  submitted: { label: "Waiting for review", tone: "info" },
  changes: { label: "Changes requested", tone: "warn" },
  approved: { label: "Approved", tone: "ok" },
  rejected: { label: "Not approved", tone: "danger" },
  published: { label: "Live", tone: "ok" },
};

export type ReviewDecision = "approve" | "changes" | "reject";

export const REVIEW_META: Record<ReviewDecision, { label: string; tone: string }> = {
  approve: { label: "Approved", tone: "ok" },
  changes: { label: "Asked for changes", tone: "warn" },
  reject: { label: "Did not approve", tone: "danger" },
};

export const REACTIONS = ["👍", "❤️", "🔥", "👏", "😮", "🤔"] as const;

export type DeliverableLinkKind = "post" | "video" | "profile" | "drive" | "shop" | "other";

export const LINK_KIND_LABEL: Record<DeliverableLinkKind, string> = {
  post: "Published post",
  video: "Video link",
  profile: "Social profile",
  drive: "Drive / cloud folder",
  shop: "Shop / product page",
  other: "Other link",
};

export type DeliverableLink = { kind: DeliverableLinkKind; url: string; label: string };

export type DeliverableAttachment = { kind: AssetKind; url: string; name: string; size: number; mime: string };

export const METRIC_KEYS = ["views", "likes", "comments", "shares", "saves", "reach", "clicks", "orders"] as const;
export type MetricKey = (typeof METRIC_KEYS)[number];
export type DeliverableMetrics = Partial<Record<MetricKey, number>>;

export type DeliverableReview = {
  id: string;
  reviewer: PersonRef | null;
  decision: ReviewDecision;
  rating: number | null;
  note: string;
  version: number;
  at: string;
};

export type DeliverableComment = {
  id: string;
  author: PersonRef | null;
  text: string;
  at: string;
  canDelete: boolean;
};

export type Deliverable = {
  id: string;
  title: string;
  type: string;
  platform: string;
  description: string;
  caption: string;
  hashtags: string;
  dueDate: string;
  publishedAt: string;
  links: DeliverableLink[];
  attachments: DeliverableAttachment[];
  metrics: DeliverableMetrics;
  metricsUpdatedAt: string;
  status: DeliverableStatus;
  version: number;
  creator: PersonRef | null;
  reviews: DeliverableReview[];
  comments: DeliverableComment[];
  reactions: { emoji: string; count: number; mine: boolean; people: string[] }[];
  averageRating: number | null;
  createdAt: string;
  updatedAt: string;
  canEdit: boolean;
  canReview: boolean;
  canDelete: boolean;
};

export const DELIVERABLE_LIMITS = {
  title: 140,
  description: 3000,
  caption: 2200,
  hashtags: 400,
  links: 12,
  attachments: 12,
  comment: 1500,
  reviewNote: 1500,
  linkLabel: 80,
};

/* ------------------------------------------------------------------ */
/* Activity log                                                        */
/* ------------------------------------------------------------------ */

export type LogArea = "note" | "todo" | "event" | "file" | "media" | "payment" | "deliverable" | "contract" | "member";

export const LOG_AREA_LABEL: Record<LogArea, string> = {
  note: "Notes",
  todo: "To-dos",
  event: "Calendar",
  file: "Files",
  media: "Media",
  payment: "Payments",
  deliverable: "Deliverables",
  contract: "Contracts",
  member: "Team",
};

export type LogEntry = {
  id: string;
  area: LogArea;
  actor: PersonRef | null;
  text: string;
  /** Tab and item the entry points to. */
  tab: WorkspaceTab | null;
  at: string;
};

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */

export type AttentionItem = {
  id: string;
  tab: WorkspaceTab;
  tone: string;
  title: string;
  detail: string;
};

export type WorkspaceOverview = {
  counts: {
    deliverables: number;
    awaitingReview: number;
    approved: number;
    live: number;
    openTodos: number;
    overdueTodos: number;
    upcomingEvents: number;
    notes: number;
    files: number;
    media: number;
    paymentsConfirmed: number;
    paymentsPending: number;
    paidTotal: number;
    contractsSigned: number;
    contractsWaiting: number;
  };
  attention: AttentionItem[];
  upcoming: SharedEvent[];
  log: LogEntry[];
};

export function isUrl(value: string): boolean {
  return /^https?:\/\/[^\s]+\.[^\s]+$/i.test(value.trim());
}
