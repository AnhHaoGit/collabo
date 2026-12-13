/* Shared types for Files: docs, sheets and booking contracts. */

import type { CompanyRef, PersonRef } from "@/lib/campaign-types";
import { COST_TYPE_LABEL, type CostKind } from "@/lib/sales-read";
import { DEFAULT_CURRENCY, formatMoney, splitMoney } from "@/lib/money";

export type DocKind = "doc" | "sheet" | "contract";
export type DocAccess = "view" | "edit";

export const DOC_KIND_META: Record<DocKind, { label: string; plural: string }> = {
  doc: { label: "Doc", plural: "Docs" },
  sheet: { label: "Sheet", plural: "Sheets" },
  contract: { label: "Contract", plural: "Contracts" },
};

export const DOC_LIMITS = {
  title: 120,
  html: 200_000,
  rows: 500,
  columns: 26,
  cell: 2_000,
  columnName: 40,
  statusOptions: 12,
  note: 600,
  text: 4_000,
  deliverables: 30,
  payments: 12,
} as const;

/* ------------------------------------------------------------------ */
/* Sheets                                                              */
/* ------------------------------------------------------------------ */

export type ColumnType = "text" | "number" | "currency" | "percent" | "date" | "status" | "link";

export const COLUMN_TYPES: { value: ColumnType; label: string; hint: string }[] = [
  { value: "text", label: "Text", hint: "Any text" },
  { value: "number", label: "Number", hint: "1,250" },
  { value: "currency", label: "Money", hint: "An amount" },
  { value: "percent", label: "Percent", hint: "30%" },
  { value: "date", label: "Date", hint: "Pick a day" },
  { value: "status", label: "Status", hint: "Pick from a list" },
  { value: "link", label: "Link", hint: "https://…" },
];

export type SheetColumn = {
  id: string;
  name: string;
  type: ColumnType;
  width: number;
  options: string[];
};

/** Look of one cell. Only set keys are stored. */
export type CellStyle = {
  b?: boolean;
  i?: boolean;
  u?: boolean;
  s?: boolean;
  color?: string;
  bg?: string;
  align?: "left" | "center" | "right";
  wrap?: boolean;
  size?: number;
};

/** Raw cell input. A value that starts with "=" is a formula.
    `styles` is keyed by "row:column" (0-based). */
export type SheetData = { columns: SheetColumn[]; rows: string[][]; frozen: number; styles?: Record<string, CellStyle>; /** Currency of the money columns. Dong when it is not set. */ currency?: string };

/** Text and fill colours offered in docs and sheets (works in light and dark). */
export const PALETTE = ["#1f2421", "#6b7280", "#b91c1c", "#c2410c", "#b45309", "#15803d", "#0f766e", "#1d4ed8", "#6d28d9", "#be185d"];
export const FILLS = ["#fee2e2", "#ffedd5", "#fef3c7", "#dcfce7", "#ccfbf1", "#dbeafe", "#ede9fe", "#fce7f3", "#f3f4f6", "#e5e7eb"];
export const SHEET_FONT_SIZES = [10, 11, 12, 13, 14, 16, 18, 22, 28];

const HEX = /^#[0-9a-f]{6}$/i;

/** Keeps only valid style keys. Used by the editor and by the server. */
export function cleanCellStyle(value: unknown): CellStyle | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  const out: CellStyle = {};
  if (input.b === true) out.b = true;
  if (input.i === true) out.i = true;
  if (input.u === true) out.u = true;
  if (input.s === true) out.s = true;
  if (input.wrap === true) out.wrap = true;
  if (typeof input.color === "string" && HEX.test(input.color)) out.color = input.color.toLowerCase();
  if (typeof input.bg === "string" && HEX.test(input.bg)) out.bg = input.bg.toLowerCase();
  if (input.align === "left" || input.align === "center" || input.align === "right") out.align = input.align;
  if (typeof input.size === "number" && SHEET_FONT_SIZES.includes(input.size)) out.size = input.size;
  return Object.keys(out).length ? out : null;
}

export function cleanCellStyles(value: unknown, rows: number, columns: number): Record<string, CellStyle> {
  const out: Record<string, CellStyle> = {};
  if (!value || typeof value !== "object") return out;
  for (const [key, raw] of Object.entries(value as Record<string, unknown>).slice(0, rows * columns)) {
    const match = key.match(/^(\d{1,4}):(\d{1,2})$/);
    if (!match || Number(match[1]) >= rows || Number(match[2]) >= columns) continue;
    const style = cleanCellStyle(raw);
    if (style) out[key] = style;
  }
  return out;
}

/** Moves cell styles after rows or columns are inserted, removed or sorted.
    `map` returns the new [row, column] or null to drop the style. */
export function remapStyles(styles: Record<string, CellStyle> | undefined, map: (row: number, column: number) => [number, number] | null): Record<string, CellStyle> {
  const out: Record<string, CellStyle> = {};
  for (const [key, style] of Object.entries(styles ?? {})) {
    const [row, column] = key.split(":").map(Number);
    const next = map(row, column);
    if (next) out[`${next[0]}:${next[1]}`] = style;
  }
  return out;
}

export const DEFAULT_STATUS_OPTIONS = ["To do", "In progress", "Waiting approval", "Approved", "Posted", "Paid"];

/* ------------------------------------------------------------------ */
/* Contracts                                                           */
/* ------------------------------------------------------------------ */

export type PartyKind = "brand" | "agency" | "kol";
export type PairType = "brand_kol" | "brand_agency" | "agency_kol";

export const PAIR_META: Record<PairType, { label: string; kinds: [PartyKind, PartyKind]; hint: string }> = {
  brand_kol: { label: "Brand ↔ KOL / KOC", kinds: ["brand", "kol"], hint: "Book a creator directly." },
  brand_agency: { label: "Brand ↔ Agency", kinds: ["brand", "agency"], hint: "Scope, fee and rules with the partner agency." },
  agency_kol: { label: "Agency ↔ KOL / KOC", kinds: ["agency", "kol"], hint: "The agency books a creator for this campaign." },
};

export const PARTY_LABEL: Record<PartyKind, string> = { brand: "Brand", agency: "Agency", kol: "KOL / KOC" };

export type ContractStatus = "draft" | "sent" | "signed" | "void";

export const CONTRACT_STATUS_META: Record<ContractStatus, { label: string; tone: "neutral" | "warn" | "ok" | "muted" }> = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Waiting for signatures", tone: "warn" },
  signed: { label: "Signed", tone: "ok" },
  void: { label: "Cancelled", tone: "muted" },
};

export type Deliverable = {
  id: string;
  platform: string;
  format: string;
  quantity: number;
  dueDate: string;
  notes: string;
};

export type PaymentMilestone = { id: string; label: string; percent: number; dueDate: string };

export type ContractTerms = {
  startDate: string;
  endDate: string;
  deliverables: Deliverable[];
  fee: number | null;
  vatIncluded: boolean;
  payments: PaymentMilestone[];
  paymentDays: number;
  usageMonths: number;
  usageChannels: string;
  exclusivityDays: number;
  exclusivityScope: string;
  revisions: number;
  approvalDays: number;
  rules: string;
  kpis: string;
  cancellation: string;
};

export const CONTRACT_PLATFORMS = ["TikTok", "Instagram", "Facebook", "YouTube", "Threads", "X", "Shopee Live", "Website", "Offline event", "Other"];
export const CONTRACT_FORMATS = ["Short video", "Livestream", "Post", "Story", "Carousel", "Long video", "Review", "Unboxing", "Event appearance", "Other"];

export type SignatureView = { name: string; title: string; signedAt: string };

export type ContractPartyView = {
  kind: PartyKind;
  company: CompanyRef | null;
  user: PersonRef | null;
  name: string;
  representative: PersonRef | null;
  representativeTitle: string;
  signature: SignatureView | null;
  viewedAt: string | null;
  /** The signed-in member speaks for this side. */
  mine: boolean;
  /** People who can be picked as signer for this side. */
  candidates: PersonRef[];
  canChangeRep: boolean;
};

export type ContractView = {
  campaign: { id: string; name: string; brand: CompanyRef; currency: string };
  pairType: PairType;
  status: ContractStatus;
  terms: ContractTerms;
  parties: [ContractPartyView, ContractPartyView];
  sentAt: string | null;
  signedAt: string | null;
  note: string;
  history: { at: string; actor: string; text: string }[];
  /** What the signed-in member can do right now. */
  can: { edit: boolean; send: boolean; sign: boolean; requestChanges: boolean; withdraw: boolean; cancel: boolean; amend: boolean };
  missing: string[];
};

/* ------------------------------------------------------------------ */
/* Documents                                                           */
/* ------------------------------------------------------------------ */

export type ChatShareView = { conversationId: string; name: string; access: DocAccess; sharedAt: string };

export type DocumentSummary = {
  id: string;
  kind: DocKind;
  title: string;
  owner: PersonRef;
  mine: boolean;
  access: DocAccess;
  campaign: { id: string; name: string } | null;
  campaignAccess: DocAccess | null;
  sharedInChats: number;
  contractStatus: ContractStatus | null;
  pairType: PairType | null;
  /** For contracts: is the signed-in member's signature still missing? */
  needsMySignature: boolean;
  updatedAt: string;
  createdAt: string;
};

export type DocumentView = DocumentSummary & {
  rev: number;
  html: string;
  sheet: SheetData | null;
  contract: ContractView | null;
  chatShares: ChatShareView[];
  updatedBy: string;
};

export type PresenceView = { id: string; username: string; avatarUrl: string };

/* ------------------------------------------------------------------ */
/* Templates                                                           */
/* ------------------------------------------------------------------ */

export type TemplateId =
  | "blank-doc"
  | "brief"
  | "meeting"
  | "blank-sheet"
  | "rate-card"
  | "content-plan"
  | "payments"
  | "shortlist"
  | "script"
  | "product-guide"
  | "cost-summary"
  | "report"
  | "orders"
  | "costs"
  | "budget"
  | "samples";

/** `money`: holds costs or orders, so a copy made in a campaign stays private until its owner shares it. */
export const TEMPLATES: { id: TemplateId; kind: Exclude<DocKind, "contract">; title: string; description: string; money?: boolean }[] = [
  { id: "blank-doc", kind: "doc", title: "Blank doc", description: "Start from an empty page." },
  { id: "brief", kind: "doc", title: "Campaign brief", description: "Goal, key message, do's and don'ts, timeline." },
  { id: "meeting", kind: "doc", title: "Meeting notes", description: "Agenda, decisions and action items." },
  { id: "script", kind: "doc", title: "Video script", description: "Hook, scenes, lines and the call to buy." },
  { id: "product-guide", kind: "doc", title: "Product guide", description: "Facts, claims and how to show the product." },
  { id: "report", kind: "doc", title: "Wrap-up report", description: "Results, what worked and what comes next." },
  { id: "cost-summary", kind: "doc", title: "Cost summary", description: "Costs in a table that Sales can read.", money: true },
  { id: "blank-sheet", kind: "sheet", title: "Blank sheet", description: "An empty grid with formulas." },
  { id: "rate-card", kind: "sheet", title: "Rate card", description: "Deliverables, unit price and totals." },
  { id: "content-plan", kind: "sheet", title: "Content schedule", description: "Who posts what, where and when." },
  { id: "payments", kind: "sheet", title: "Payment tracker", description: "Milestones, amounts and paid status." },
  { id: "shortlist", kind: "sheet", title: "KOL shortlist", description: "Creators, followers, rate and status." },
  { id: "orders", kind: "sheet", title: "Order list", description: "Orders to import into Sales.", money: true },
  { id: "costs", kind: "sheet", title: "Campaign costs", description: "All costs, ready to read into Sales.", money: true },
  { id: "budget", kind: "sheet", title: "Budget plan", description: "Planned and actual amounts, side by side.", money: true },
  { id: "samples", kind: "sheet", title: "Sample tracker", description: "Products sent to creators and their status." },
];

let counter = 0;
export function newId(prefix = "x"): string {
  counter = (counter + 1) % 1_000_000;
  return `${prefix}${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function col(name: string, type: ColumnType, width = 160, options: string[] = []): SheetColumn {
  return { id: newId("c"), name, type, width, options: type === "status" && !options.length ? DEFAULT_STATUS_OPTIONS : options };
}

function blankRows(count: number, width: number): string[][] {
  return Array.from({ length: count }, () => Array.from({ length: width }, () => ""));
}

/** Cost lines every campaign starts from. Amounts are left for the person to fill in. */
function costLines(products: string[]): [CostKind, string][] {
  return [
    ...(products.length ? products.slice(0, 60) : [""]).map((name): [CostKind, string] => ["product", name]),
    ["shop_percent", "TikTok Shop"],
    ["shop_fixed", "TikTok Shop"],
    ["shop_percent", "Shopee"],
    ["shop_fixed", "Shopee"],
    ["per_order", "Packing and delivery"],
    ["per_return", "Lost on each return"],
    ["campaign", "Creator fee"],
    ["campaign", "Ads"],
    ["campaign", "Samples"],
  ];
}

/** `products` fills in the product names of a campaign. */
export function templateSheet(id: TemplateId, products: string[] = []): SheetData {
  /* A list to pick from keeps names exact. Long names would be cut in it, so those stay text. */
  const productColumn = (name: string) => (products.length && products.length <= DOC_LIMITS.statusOptions && products.every((item) => item.length <= 40) ? col(name, "status", 220, [...new Set(products)]) : col(name, "text", 220));
  if (id === "orders") {
    const columns = [
      col("Order number", "text", 150),
      col("Order date", "date", 130),
      productColumn("Product name"),
      col("Quantity", "number", 100),
      col("Amount paid", "currency", 150),
      col("Order status", "status", 140, ["Delivered", "On the way", "Returned", "Cancelled"]),
      col("Code", "text", 140),
    ];
    return { columns, rows: blankRows(30, columns.length), frozen: 0 };
  }
  if (id === "costs") {
    const columns = [
      col("Type", "status", 170, Object.values(COST_TYPE_LABEL)),
      col("Name", "text", 230),
      col("Amount", "number", 140),
      col("Creator", "text", 150),
      col("Notes", "text", 220),
    ];
    return { columns, rows: [...costLines(products).map(([kind, name]) => [COST_TYPE_LABEL[kind], name, "", "", ""]), ...blankRows(5, columns.length)], frozen: 0 };
  }
  if (id === "budget") {
    const columns = [
      col("Cost", "text", 200),
      col("Paid to", "text", 160),
      col("Planned", "currency", 150),
      col("Actual", "currency", 150),
      col("Left", "currency", 150),
      col("Status", "status", 130, ["Planned", "Approved", "Paid"]),
      col("Notes", "text", 200),
    ];
    const names = ["Creator fees", "Ads", "Samples", "Production", "Gifts and vouchers", "Other"];
    const rows = [...names.map((name, index) => [name, "", "", "", `=C${index + 1}-D${index + 1}`, "Planned", ""]), ["Total", "", `=SUM(C1:C${names.length})`, `=SUM(D1:D${names.length})`, `=SUM(E1:E${names.length})`, "", ""]];
    return { columns, rows, frozen: 0 };
  }
  if (id === "samples") {
    const columns = [
      col("Creator", "text", 160),
      productColumn("Product"),
      col("Qty", "number", 80),
      col("Sent on", "date", 130),
      col("Tracking number", "text", 170),
      col("Status", "status", 140, ["To send", "Sent", "Received", "Sent back"]),
      col("Post by", "date", 130),
      col("Notes", "text", 200),
    ];
    return { columns, rows: blankRows(12, columns.length), frozen: 0 };
  }
  if (id === "rate-card") {
    const columns = [
      col("Platform", "status", 140, CONTRACT_PLATFORMS),
      col("Deliverable", "text", 200),
      col("Qty", "number", 80),
      col("Unit price", "currency", 150),
      col("Total", "currency", 160),
      col("Notes", "text", 220),
    ];
    const rows = [
      ["TikTok", "Short video 60s", "2", "8000000", "=C1*D1", ""],
      ["Instagram", "Story set (3 frames)", "1", "3000000", "=C2*D2", ""],
      ["Facebook", "Post", "1", "2500000", "=C3*D3", ""],
      ["", "", "", "", "", ""],
      ["", "Grand total", "", "", "=SUM(E1:E4)", ""],
    ];
    return { columns, rows, frozen: 0 };
  }
  if (id === "content-plan") {
    const columns = [
      col("Post date", "date", 130),
      col("Creator", "text", 150),
      col("Platform", "status", 130, CONTRACT_PLATFORMS),
      col("Format", "status", 140, CONTRACT_FORMATS),
      col("Topic / hook", "text", 220),
      col("Status", "status", 150),
      col("Link", "link", 200),
    ];
    return { columns, rows: blankRows(8, columns.length), frozen: 0 };
  }
  if (id === "payments") {
    const columns = [
      col("Milestone", "text", 200),
      col("Payee", "text", 150),
      col("Due", "date", 130),
      col("Share", "percent", 90),
      col("Amount", "currency", 160),
      col("Status", "status", 130, ["Not due", "Invoiced", "Paid", "Late"]),
    ];
    const rows = [
      ["Deposit", "", "", "50", "", "Not due"],
      ["After posting", "", "", "50", "", "Not due"],
      ["", "", "", "", "", ""],
      ["Total", "", "", "=SUM(D1:D3)", "=SUM(E1:E3)", ""],
    ];
    return { columns, rows, frozen: 0 };
  }
  if (id === "shortlist") {
    const columns = [
      col("Creator", "text", 160),
      col("Profile", "link", 200),
      col("Platform", "status", 130, CONTRACT_PLATFORMS),
      col("Followers", "number", 120),
      col("Engagement", "percent", 120),
      col("Rate", "currency", 150),
      col("Status", "status", 150, ["Shortlisted", "Contacted", "Negotiating", "Booked", "Passed"]),
    ];
    return { columns, rows: blankRows(10, columns.length), frozen: 0 };
  }
  const columns = ["A", "B", "C", "D", "E", "F"].map((name) => col(name, "text", 140));
  return { columns, rows: blankRows(20, columns.length), frozen: 0 };
}

export function templateHtml(id: TemplateId, campaignName = "", products: string[] = [], currency = DEFAULT_CURRENCY): string {
  const name = campaignName ? escapeText(campaignName) : "Campaign";
  const table = (head: string[], rows: string[][]) => `<table><tbody><tr>${head.map((cell) => `<th>${cell}</th>`).join("")}</tr>${rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  if (id === "cost-summary") {
    return [
      `<h1>${name} — costs</h1>`,
      `<p>Fill in the Amount column. Write money in ${currency} and shop fees in percent. Empty rows are skipped. Then open Sales, Costs, Fill from a file.</p>`,
      table(["Type", "Name", "Amount", "Creator"], costLines(products).map(([kind, label]) => [COST_TYPE_LABEL[kind], escapeText(label), "", ""])),
      `<h2>Notes</h2><p></p>`,
    ].join("");
  }
  if (id === "script") {
    return [
      `<h1>${name} — video script</h1>`,
      `<p><strong>Creator:</strong> </p><p><strong>Platform and length:</strong> </p><p><strong>Post date:</strong> </p>`,
      `<h2>Hook (first 3 seconds)</h2><p>What makes people stop scrolling?</p>`,
      `<h2>Scenes</h2>`,
      table(["Time", "What we see", "What is said", "Text on screen"], [["0–3s", "", "", ""], ["3–15s", "", "", ""], ["15–40s", "", "", ""], ["40–60s", "", "", ""]]),
      `<h2>Call to buy</h2><p>Where to buy, and the creator's code.</p>`,
      `<h2>Caption and hashtags</h2><p></p>`,
      `<h2>Before posting</h2><ul><li>The post is marked as advertising</li><li>The link or code works</li><li>No claims outside the product guide</li></ul>`,
    ].join("");
  }
  if (id === "product-guide") {
    return [
      `<h1>${name} — product guide</h1>`,
      ...(products.length ? products.slice(0, 20) : ["Product name"]).map((product) => `<h2>${escapeText(product)}</h2>${table(["Detail", "Answer"], [["What it does", ""], ["Who it is for", ""], ["Ingredients or materials", ""], ["How to use it", ""], ["Price and offer", ""], ["Where to buy", ""]])}`),
      `<h2>Say</h2><ul><li></li></ul>`,
      `<h2>Don't say</h2><ul><li>Anything the brand can't prove</li></ul>`,
      `<h2>Common questions</h2><p><strong>Question:</strong> </p><p><strong>Answer:</strong> </p>`,
    ].join("");
  }
  if (id === "report") {
    return [
      `<h1>${name} — wrap-up report</h1>`,
      `<h2>In short</h2><p>Three sentences: what we did, what came out, what we do next.</p>`,
      `<h2>Results</h2>`,
      table(["Measure", "Goal", "Result"], [["Views", "", ""], ["Reactions", "", ""], ["Orders", "", ""], ["Revenue", "", ""], ["Cost", "", ""], ["Profit", "", ""]]),
      `<h2>Creators</h2>`,
      table(["Creator", "Views", "Orders", "Work again?"], [["", "", "", ""], ["", "", "", ""]]),
      `<h2>What worked</h2><ul><li></li></ul>`,
      `<h2>What did not</h2><ul><li></li></ul>`,
      `<h2>Next steps</h2><ul><li>Who — what — by when</li></ul>`,
    ].join("");
  }
  if (id === "brief") {
    return [
      `<h1>${name} — brief</h1>`,
      `<h2>Goal</h2><p>What should change after this campaign?</p>`,
      `<h2>Key message</h2><p>One sentence people should remember.</p>`,
      `<h2>Audience</h2><p>Who we talk to, age, interests, where they spend time.</p>`,
      `<h2>Deliverables</h2><ul><li>2 × TikTok short video</li><li>1 × Instagram story set</li></ul>`,
      `<h2>Do</h2><ul><li>Show the product in the first 3 seconds</li></ul>`,
      `<h2>Don't</h2><ul><li>Mention competitor brands</li></ul>`,
      `<h2>Timeline</h2><table><tbody><tr><th>Step</th><th>Date</th></tr><tr><td>Script</td><td></td></tr><tr><td>Draft video</td><td></td></tr><tr><td>Posting</td><td></td></tr></tbody></table>`,
    ].join("");
  }
  if (id === "meeting") {
    return [
      `<h1>Meeting notes</h1>`,
      `<p><strong>Date:</strong> </p><p><strong>People:</strong> </p>`,
      `<h2>Agenda</h2><ol><li></li></ol>`,
      `<h2>Decisions</h2><ul><li></li></ul>`,
      `<h2>Action items</h2><ul><li>Who — what — by when</li></ul>`,
    ].join("");
  }
  return "<p></p>";
}

export function escapeText(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] as string);
}

/* ------------------------------------------------------------------ */
/* Contract template and smart fields                                  */
/* ------------------------------------------------------------------ */

export type SmartField =
  | "campaign"
  | "partyA"
  | "partyB"
  | "repA"
  | "repB"
  | "start"
  | "end"
  | "fee"
  | "deliverables"
  | "payments"
  | "usage"
  | "exclusivity"
  | "revisions"
  | "approval"
  | "paymentDays";

export const SMART_FIELDS: { id: SmartField; label: string }[] = [
  { id: "campaign", label: "Campaign" },
  { id: "partyA", label: "Party A" },
  { id: "partyB", label: "Party B" },
  { id: "repA", label: "Party A signer" },
  { id: "repB", label: "Party B signer" },
  { id: "start", label: "Start date" },
  { id: "end", label: "End date" },
  { id: "fee", label: "Total fee" },
  { id: "deliverables", label: "Deliverables" },
  { id: "payments", label: "Payment schedule" },
  { id: "paymentDays", label: "Payment days" },
  { id: "usage", label: "Usage rights" },
  { id: "exclusivity", label: "Exclusivity" },
  { id: "revisions", label: "Revision rounds" },
  { id: "approval", label: "Approval time" },
];

function field(id: SmartField): string {
  return `<span data-field="${id}"></span>`;
}

export function contractTemplateHtml(): string {
  return [
    `<h1>Booking agreement</h1>`,
    `<p>This agreement is made for the campaign ${field("campaign")} between ${field("partyA")} (“Party A”) and ${field("partyB")} (“Party B”).</p>`,
    `<h2>1. Scope of work</h2>`,
    `<p>Party B will create and publish: ${field("deliverables")}.</p>`,
    `<p>The work runs from ${field("start")} to ${field("end")}.</p>`,
    `<h2>2. Fee and payment</h2>`,
    `<p>The total fee is ${field("fee")}. Payment schedule: ${field("payments")}. Each payment is made within ${field("paymentDays")} days after a valid invoice.</p>`,
    `<h2>3. Review and approval</h2>`,
    `<p>Party B sends drafts before posting. Party A answers within ${field("approval")} and may ask for up to ${field("revisions")} rounds of changes.</p>`,
    `<h2>4. Usage rights</h2>`,
    `<p>${field("usage")}</p>`,
    `<h2>5. Exclusivity</h2>`,
    `<p>${field("exclusivity")}</p>`,
    `<h2>6. Content rules</h2>`,
    `<p>Both parties follow the rules in the Terms section of this contract, Vietnamese advertising law and each platform's policy. Paid content is labelled as advertising.</p>`,
    `<h2>7. Cancellation</h2>`,
    `<p>See the cancellation terms in the Terms section. Work already approved is paid in full.</p>`,
    `<h2>8. Confidentiality</h2>`,
    `<p>Both parties keep briefs, prices and unpublished content private until the campaign goes live.</p>`,
    `<h2>9. Signatures</h2>`,
    `<p>This agreement takes effect when ${field("repA")} for Party A and ${field("repB")} for Party B have both signed on Collabo.</p>`,
  ].join("");
}

export function emptyTerms(start = "", end = ""): ContractTerms {
  return {
    startDate: start,
    endDate: end,
    deliverables: [{ id: newId("d"), platform: "TikTok", format: "Short video", quantity: 1, dueDate: "", notes: "" }],
    fee: null,
    vatIncluded: false,
    payments: [
      { id: newId("p"), label: "Deposit on signing", percent: 50, dueDate: "" },
      { id: newId("p"), label: "After posting", percent: 50, dueDate: "" },
    ],
    paymentDays: 15,
    usageMonths: 3,
    usageChannels: "Brand's own social channels and paid ads",
    exclusivityDays: 0,
    exclusivityScope: "",
    revisions: 2,
    approvalDays: 2,
    rules: "",
    kpis: "",
    cancellation: "Either party can cancel with 7 days' written notice. Deposits for work already started are not refunded.",
  };
}

/** Plain text for one smart field, used in the editor and the print view. */
export function smartFieldText(id: SmartField, contract: Pick<ContractView, "campaign" | "parties" | "terms">): string {
  const terms = contract.terms;
  const [a, b] = contract.parties;
  const money = (value: number | null) => formatMoney(value, contract.campaign.currency);
  const day = (value: string) => (value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");
  switch (id) {
    case "campaign":
      return contract.campaign.name;
    case "partyA":
      return a.name;
    case "partyB":
      return b.name;
    case "repA":
      return a.representative?.username ?? "—";
    case "repB":
      return b.representative?.username ?? "—";
    case "start":
      return day(terms.startDate);
    case "end":
      return day(terms.endDate);
    case "fee":
      return `${money(terms.fee)}${terms.fee ? (terms.vatIncluded ? " (VAT included)" : " (before VAT)") : ""}`;
    case "deliverables":
      return terms.deliverables.length
        ? terms.deliverables.map((item) => `${item.quantity} × ${item.platform} ${item.format.toLowerCase()}${item.dueDate ? ` by ${day(item.dueDate)}` : ""}`).join("; ")
        : "—";
    case "payments": {
      const parts = splitMoney(terms.fee ?? 0, terms.payments.map((item) => item.percent), contract.campaign.currency);
      return terms.payments.length
        ? terms.payments
            .map((item, index) => `${item.label} ${item.percent}%${terms.fee ? ` (${money(parts[index])})` : ""}${item.dueDate ? ` by ${day(item.dueDate)}` : ""}`)
            .join("; ")
        : "—";
    }
    case "paymentDays":
      return String(terms.paymentDays);
    case "usage":
      return terms.usageMonths
        ? `Party A may reuse the content for ${terms.usageMonths} month${terms.usageMonths === 1 ? "" : "s"}${terms.usageChannels ? ` on ${terms.usageChannels}` : ""}.`
        : "Party A may only share the original posts. No reuse in ads.";
    case "exclusivity":
      return terms.exclusivityDays
        ? `Party B will not work with competing brands${terms.exclusivityScope ? ` (${terms.exclusivityScope})` : ""} for ${terms.exclusivityDays} days after the last post.`
        : "No exclusivity.";
    case "revisions":
      return String(terms.revisions);
    case "approval":
      return `${terms.approvalDays} working day${terms.approvalDays === 1 ? "" : "s"}`;
  }
}

/** Contract checks before it can go out for signatures. */
export function contractMissing(terms: ContractTerms, parties: { representative: unknown }[]): string[] {
  const missing: string[] = [];
  if (!terms.startDate || !terms.endDate) missing.push("Start and end dates");
  else if (terms.endDate < terms.startDate) missing.push("End date must be after the start date");
  if (!terms.deliverables.length) missing.push("At least one deliverable");
  if (terms.deliverables.some((item) => !item.platform || !item.format || item.quantity < 1)) missing.push("Platform, format and quantity on every deliverable");
  if (terms.fee === null || terms.fee < 0) missing.push("Total fee");
  const percent = terms.payments.reduce((sum, item) => sum + item.percent, 0);
  if (terms.fee && terms.payments.length && percent !== 100) missing.push(`Payment shares add up to ${percent}%, not 100%`);
  if (parties.some((party) => !party.representative)) missing.push("A signer for both sides");
  return missing;
}
