import { randomUUID } from "node:crypto";
import { ObjectId, type Collection, type Filter } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { isLead, memberOf, type CampaignDocument, type CampaignMemberDocument, type Viewer } from "@/lib/db/campaigns";
import { listDocuments, peopleMap } from "@/lib/db/documents";
import { appUrl, notifyDirect } from "@/lib/db/notify";
import {
  eventView,
  noteView,
  parseEvent,
  parseNote,
  parseTodo,
  plannerCollections,
  todoView,
  type EventDocument,
  type NoteDocument,
  type TodoDocument,
} from "@/lib/db/planner";
import { releaseMedia } from "@/lib/cloud-media";
import { CREATOR_FEE, MAX_UNPAID_CREATORS, PLAN_CURRENCY } from "@/lib/plans";
import { currencyOf, isCurrency, moneyText, roundMoney } from "@/lib/money";
import type { PersonRef } from "@/lib/campaign-types";
import {
  ASSET_CATEGORIES,
  DELIVERABLE_LIMITS,
  LINK_KIND_LABEL,
  METRIC_KEYS,
  REACTIONS,
  isUrl,
  type AssetCategory,
  type AssetKind,
  type AttentionItem,
  type CampaignAsset,
  type Deliverable,
  type DeliverableAttachment,
  type DeliverableLink,
  type DeliverableLinkKind,
  type DeliverableMetrics,
  type DeliverableStatus,
  type LogArea,
  type LogEntry,
  type PaymentStatus,
  type ReviewDecision,
  type SharedEvent,
  type SharedNote,
  type SharedTodo,
  type WorkspaceOverview,
  type WorkspaceTab,
} from "@/lib/workspace-types";

type Input = Record<string, unknown>;
export type Result<T> = { ok: true; value: T } | { ok: false; error: string; status: number };

const fail = (error: string, status = 422) => ({ ok: false as const, error, status });

/* ------------------------------------------------------------------ */
/* Access                                                              */
/* ------------------------------------------------------------------ */

/** One member working inside one campaign. */
export type Space = {
  id: string;
  campaign: CampaignDocument;
  viewer: Viewer;
  me: CampaignMemberDocument;
  lead: boolean;
};

export function spaceOf(campaign: CampaignDocument, viewer: Viewer): Space | null {
  const me = memberOf(campaign, viewer.id);
  if (!me) return null;
  return { id: String(campaign._id), campaign, viewer, me, lead: isLead(campaign, viewer.id) };
}

function campaignName(space: Space) {
  return space.campaign.fields.overview.name || "the campaign";
}

function dashboardLink(space: Space, tab: WorkspaceTab) {
  return appUrl(`/app/campaigns/${space.id}/dashboard?tab=${tab}`);
}

function objectId(id: string): ObjectId | null {
  return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/* ------------------------------------------------------------------ */
/* Collections                                                         */
/* ------------------------------------------------------------------ */

type LogDocument = {
  _id?: ObjectId;
  campaignId: string;
  area: LogArea;
  actorId: string;
  text: string;
  tab: WorkspaceTab | null;
  at: Date;
};

type AssetDocument = {
  _id?: ObjectId;
  campaignId: string;
  category: AssetCategory;
  kind: AssetKind;
  url: string;
  name: string;
  size: number;
  mime: string;
  caption: string;
  uploaderId: string;
  payment: {
    amount: number;
    currency: string;
    paidOn: string;
    reference: string;
    payeeId: string;
    status: PaymentStatus;
    decidedBy: string;
    decidedAt: Date | null;
    decisionNote: string;
  } | null;
  /** More pages of the same receipt or proof. */
  extras?: { url: string; name: string; mime: string; size: number }[];
  createdAt: Date;
};

type DeliverableDocument = {
  _id?: ObjectId;
  campaignId: string;
  creatorId: string;
  title: string;
  description: string;
  caption: string;
  hashtags: string;
  dueDate: string;
  publishedAt: string;
  links: DeliverableLink[];
  attachments: DeliverableAttachment[];
  metrics: DeliverableMetrics;
  metricsUpdatedAt: Date | null;
  status: DeliverableStatus;
  version: number;
  reviews: { id: string; reviewerId: string; decision: ReviewDecision; rating: number | null; note: string; version: number; at: Date }[];
  comments: { id: string; authorId: string; text: string; at: Date }[];
  reactions: { userId: string; emoji: string }[];
  createdAt: Date;
  updatedAt: Date;
};

let indexes: Promise<void> | undefined;

async function ensureIndexes() {
  if (!indexes) {
    indexes = (async () => {
      const db = await getDatabase();
      await Promise.all([
        db.collection("campaign_log").createIndex({ campaignId: 1, at: -1 }),
        db.collection("campaign_assets").createIndex({ campaignId: 1, category: 1, createdAt: -1 }),
        db.collection("campaign_deliverables").createIndex({ campaignId: 1, updatedAt: -1 }),
        db.collection("calendar_events").createIndex({ campaignId: 1, start: 1 }),
        db.collection("todos").createIndex({ campaignId: 1, done: 1 }),
        db.collection("notes").createIndex({ campaignId: 1, updatedAt: -1 }),
      ]);
    })().catch((error) => {
      indexes = undefined;
      throw error;
    });
  }
  await indexes;
}

async function logs(): Promise<Collection<LogDocument>> {
  await ensureIndexes();
  return (await getDatabase()).collection<LogDocument>("campaign_log");
}

async function assets(): Promise<Collection<AssetDocument>> {
  await ensureIndexes();
  return (await getDatabase()).collection<AssetDocument>("campaign_assets");
}

async function deliverables(): Promise<Collection<DeliverableDocument>> {
  await ensureIndexes();
  return (await getDatabase()).collection<DeliverableDocument>("campaign_deliverables");
}

/* ------------------------------------------------------------------ */
/* Activity log                                                        */
/* ------------------------------------------------------------------ */

/** Every change in the dashboard is written down, so all sides can see who did what. */
export async function logAction(space: Space, area: LogArea, line: string, tab: WorkspaceTab | null = null): Promise<void> {
  try {
    await (await logs()).insertOne({ campaignId: space.id, area, actorId: space.viewer.id, text: line.slice(0, 400), tab, at: new Date() });
  } catch (error) {
    console.error("[workspace] could not write the activity log", error);
  }
}

export async function listLog(space: Space, options: { area?: string; limit?: number; before?: string } = {}): Promise<LogEntry[]> {
  const filter: Filter<LogDocument> = { campaignId: space.id };
  if (options.area && options.area !== "all") filter.area = options.area as LogArea;
  const before = options.before ? new Date(options.before) : null;
  if (before && !Number.isNaN(before.getTime())) filter.at = { $lt: before };
  const limit = Math.min(options.limit ?? 50, 200);
  const rows = await (await logs()).find(filter).sort({ at: -1 }).limit(limit).toArray();
  /* Team changes (invites, roles, approvals) are kept on the campaign itself. */
  const team =
    !options.area || options.area === "all" || options.area === "member"
      ? (space.campaign.activity ?? [])
          .filter((entry) => !before || Number.isNaN(before.getTime()) || entry.at < before)
          .map((entry, index) => ({ _id: `team-${entry.at.getTime()}-${index}`, area: "member" as LogArea, actorId: entry.actorId, text: entry.text, tab: "members" as WorkspaceTab, at: entry.at }))
      : [];
  const merged = [...rows, ...team].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, limit);
  const people = await peopleMap(merged.map((row) => row.actorId));
  return merged.map((row) => ({
    id: String(row._id),
    area: row.area,
    actor: people.get(row.actorId) ?? null,
    text: row.text,
    tab: row.tab,
    at: row.at.toISOString(),
  }));
}

/* ------------------------------------------------------------------ */
/* Shared notes, calendar and to-dos                                   */
/* ------------------------------------------------------------------ */

export type PlannerKind = "notes" | "todos" | "events";

const PLANNER_META: Record<PlannerKind, { area: LogArea; tab: WorkspaceTab; noun: string }> = {
  notes: { area: "note", tab: "notes", noun: "note" },
  todos: { area: "todo", tab: "todos", noun: "to-do" },
  events: { area: "event", tab: "calendar", noun: "event" },
};

type PlannerDoc = NoteDocument | TodoDocument | EventDocument;

async function plannerCollection(kind: PlannerKind): Promise<Collection<PlannerDoc>> {
  await ensureIndexes();
  const getter = kind === "notes" ? plannerCollections.notes : kind === "todos" ? plannerCollections.todos : plannerCollections.events;
  return (await getter()) as unknown as Collection<PlannerDoc>;
}

function canEditItem(space: Space, doc: { userId: string; assigneeId?: string | null }): boolean {
  return space.lead || doc.userId === space.viewer.id || doc.assigneeId === space.viewer.id;
}

function memberIds(space: Space) {
  return new Set(space.campaign.members.map((member) => member.userId));
}

function shared(space: Space, kind: PlannerKind, doc: PlannerDoc, people: Map<string, PersonRef>) {
  const base = { author: people.get(doc.userId) ?? null, canEdit: canEditItem(space, doc as { userId: string; assigneeId?: string | null }) };
  if (kind === "notes") return { ...noteView(doc as NoteDocument), ...base } satisfies SharedNote;
  if (kind === "events") return { ...eventView(doc as EventDocument), ...base } satisfies SharedEvent;
  const todo = doc as TodoDocument;
  return {
    ...todoView(todo),
    ...base,
    assignee: todo.assigneeId ? people.get(todo.assigneeId) ?? null : null,
    doneBy: todo.doneBy ? people.get(todo.doneBy) ?? null : null,
  } satisfies SharedTodo;
}

function peopleIds(docs: PlannerDoc[]) {
  return docs.flatMap((doc) => [doc.userId, (doc as TodoDocument).assigneeId ?? "", (doc as TodoDocument).doneBy ?? ""]);
}

export async function listShared(space: Space, kind: PlannerKind) {
  const collection = await plannerCollection(kind);
  const sort = kind === "notes" ? { pinned: -1, updatedAt: -1 } : kind === "events" ? { start: 1 } : { done: 1, createdAt: -1 };
  const docs = await collection.find({ campaignId: space.id }).sort(sort as never).limit(1500).toArray();
  const people = await peopleMap(peopleIds(docs));
  return docs.map((doc) => shared(space, kind, doc, people));
}

/** The viewer's own planner items that are not on this dashboard yet. */
export async function postable(space: Space, kind: PlannerKind) {
  const collection = await plannerCollection(kind);
  const filter: Filter<PlannerDoc> = { userId: space.viewer.id, campaignOnly: { $ne: true }, $or: [{ campaignId: null }, { campaignId: { $exists: false } }] };
  if (kind === "todos") filter.done = false;
  if (kind === "events") (filter as Filter<EventDocument>).end = { $gte: new Date(Date.now() - 30 * 86_400_000) };
  const docs = await collection.find(filter).sort({ updatedAt: -1 }).limit(100).toArray();
  return docs.map((doc) => ({ id: String(doc._id), title: doc.title || (doc as NoteDocument).body?.slice(0, 60) || "Untitled" }));
}

function assigneeFrom(space: Space, value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const id = text(value, 40);
  return memberIds(space).has(id) ? id : undefined;
}

async function viewOne(space: Space, kind: PlannerKind, doc: PlannerDoc) {
  const people = await peopleMap(peopleIds([doc]));
  return shared(space, kind, doc, people);
}

export async function createShared(space: Space, kind: PlannerKind, input: Input): Promise<Result<unknown>> {
  const collection = await plannerCollection(kind);
  const meta = PLANNER_META[kind];
  const now = new Date();

  /* Post an item from my own planner: it stays mine and stays in my planner. */
  if (typeof input.fromId === "string") {
    const _id = objectId(input.fromId);
    const own = _id ? await collection.findOne({ _id, userId: space.viewer.id }) : null;
    if (!own) return fail("We couldn't find that item in your planner.", 404);
    if (own.campaignId) return fail("It is already on a campaign dashboard.", 409);
    await collection.updateOne({ _id: own._id }, { $set: { campaignId: space.id } });
    const label = own.title || "a note";
    await logAction(space, meta.area, `posted ${meta.noun} “${label}” from their planner`, meta.tab);
    return { ok: true, value: await viewOne(space, kind, { ...own, campaignId: space.id }) };
  }

  const parsed = kind === "notes" ? parseNote(input) : kind === "todos" ? parseTodo(input) : parseEvent(input);
  if (!parsed.ok) return fail(parsed.error);
  const doc: PlannerDoc = {
    ...(parsed.value as object),
    userId: space.viewer.id,
    source: null,
    campaignId: space.id,
    campaignOnly: true,
    createdAt: now,
    updatedAt: now,
  } as PlannerDoc;
  if (kind === "todos") {
    const assignee = assigneeFrom(space, input.assigneeId);
    (doc as TodoDocument).assigneeId = assignee ?? null;
    (doc as TodoDocument).doneBy = (doc as TodoDocument).done ? space.viewer.id : null;
  }
  const result = await collection.insertOne(doc);
  const saved = { ...doc, _id: result.insertedId };
  const label = saved.title || "a note";
  const assigneeId = (saved as TodoDocument).assigneeId;
  await logAction(space, meta.area, `added ${meta.noun} “${label}”`, meta.tab);
  if (kind === "todos" && assigneeId && assigneeId !== space.viewer.id) {
    void notifyDirect(space.viewer.id, assigneeId, `I assigned you a to-do in ${campaignName(space)}: “${label}”.\n${dashboardLink(space, "todos")}`);
  }
  return { ok: true, value: await viewOne(space, kind, saved) };
}

export async function updateShared(space: Space, kind: PlannerKind, itemId: string, input: Input): Promise<Result<unknown>> {
  const collection = await plannerCollection(kind);
  const meta = PLANNER_META[kind];
  const _id = objectId(itemId);
  const existing = _id ? await collection.findOne({ _id, campaignId: space.id }) : null;
  if (!existing) return fail(`We couldn't find this ${meta.noun}.`, 404);

  const keys = Object.keys(input);
  /* Anyone in the campaign can tick a to-do or pick it up. */
  const tickOnly = kind === "todos" && keys.every((key) => key === "done" || key === "assigneeId");
  if (!tickOnly && !canEditItem(space, existing as { userId: string; assigneeId?: string | null })) {
    return fail(`Only the person who added this ${meta.noun} or a Campaign Lead can change it.`, 403);
  }

  const parsed = kind === "notes" ? parseNote(input, existing as NoteDocument) : kind === "todos" ? parseTodo(input, existing as TodoDocument) : parseEvent(input, existing as EventDocument);
  if (!parsed.ok) return fail(parsed.error);
  const next = { ...existing, ...(parsed.value as object), updatedAt: new Date() } as PlannerDoc;
  const lines: string[] = [];
  if (kind === "todos") {
    const todo = next as TodoDocument;
    const before = existing as TodoDocument;
    const assignee = assigneeFrom(space, input.assigneeId);
    if (assignee !== undefined) todo.assigneeId = assignee;
    if (todo.done && !before.done) {
      todo.doneBy = space.viewer.id;
      lines.push(`completed to-do “${todo.title}”`);
    } else if (!todo.done && before.done) {
      todo.doneBy = null;
      lines.push(`reopened to-do “${todo.title}”`);
    }
    if ((todo.assigneeId ?? null) !== (before.assigneeId ?? null)) {
      const people = await peopleMap([todo.assigneeId ?? ""]);
      lines.push(todo.assigneeId ? `assigned “${todo.title}” to ${people.get(todo.assigneeId)?.username ?? "someone"}` : `unassigned “${todo.title}”`);
      if (todo.assigneeId && todo.assigneeId !== space.viewer.id) {
        void notifyDirect(space.viewer.id, todo.assigneeId, `I assigned you a to-do in ${campaignName(space)}: “${todo.title}”.\n${dashboardLink(space, "todos")}`);
      }
    }
  }
  const onlyPin = kind === "notes" && keys.every((key) => key === "pinned");
  if (onlyPin) next.updatedAt = existing.updatedAt;
  if (!lines.length && !onlyPin) lines.push(`edited ${meta.noun} “${next.title || "a note"}”`);
  await collection.replaceOne({ _id: existing._id }, next);
  for (const line of lines) await logAction(space, meta.area, line, meta.tab);
  return { ok: true, value: await viewOne(space, kind, next) };
}

/** Takes an item off the dashboard. Items posted from someone's planner go back to just being theirs. */
export async function removeShared(space: Space, kind: PlannerKind, itemId: string): Promise<Result<null>> {
  const collection = await plannerCollection(kind);
  const meta = PLANNER_META[kind];
  const _id = objectId(itemId);
  const existing = _id ? await collection.findOne({ _id, campaignId: space.id }) : null;
  if (!existing) return fail(`We couldn't find this ${meta.noun}.`, 404);
  if (!(space.lead || existing.userId === space.viewer.id)) return fail(`Only the person who added this ${meta.noun} or a Campaign Lead can remove it.`, 403);
  if (existing.campaignOnly) await collection.deleteOne({ _id: existing._id });
  else await collection.updateOne({ _id: existing._id }, { $set: { campaignId: null } });
  await logAction(space, meta.area, `removed ${meta.noun} “${existing.title || "a note"}”`, meta.tab);
  return { ok: true, value: null };
}

/* ------------------------------------------------------------------ */
/* Media, payments, proofs and files                                   */
/* ------------------------------------------------------------------ */

function cloudUrl(value: string): boolean {
  return /^https:\/\/res\.cloudinary\.com\/[^/]+\/(image|video|raw)\/upload\//.test(value);
}

function kindOf(mime: string): AssetKind {
  return mime.startsWith("image/") ? "image" : mime.startsWith("video/") ? "video" : "file";
}

function assetView(space: Space, doc: AssetDocument, people: Map<string, PersonRef>): CampaignAsset {
  const payment = doc.payment;
  return {
    id: String(doc._id),
    category: doc.category,
    kind: doc.kind,
    url: doc.url,
    name: doc.name,
    size: doc.size,
    mime: doc.mime,
    caption: doc.caption,
    uploader: people.get(doc.uploaderId) ?? null,
    payment: payment
      ? {
          amount: payment.amount,
          currency: payment.currency,
          paidOn: payment.paidOn,
          reference: payment.reference,
          payee: people.get(payment.payeeId) ?? null,
          status: payment.status,
          decidedBy: payment.decidedBy ? people.get(payment.decidedBy) ?? null : null,
          decidedAt: payment.decidedAt ? payment.decidedAt.toISOString() : "",
          decisionNote: payment.decisionNote,
        }
      : null,
    extras: (doc.extras ?? []).map((item) => ({ ...item, kind: kindOf(item.mime) })),
    createdAt: doc.createdAt.toISOString(),
    /* A confirmed payment stays as a record for both sides. */
    canDelete: (space.lead || doc.uploaderId === space.viewer.id) && payment?.status !== "confirmed",
    canDecide: Boolean(payment && payment.payeeId === space.viewer.id),
  };
}

export async function listAssets(space: Space, category: string | null): Promise<CampaignAsset[]> {
  const filter: Filter<AssetDocument> = { campaignId: space.id };
  if (category && (ASSET_CATEGORIES as readonly string[]).includes(category)) filter.category = category as AssetCategory;
  else filter.category = { $ne: "file" };
  const rows = await (await assets()).find(filter).sort({ createdAt: -1 }).limit(600).toArray();
  const people = await peopleMap(rows.flatMap((row) => [row.uploaderId, row.payment?.payeeId ?? "", row.payment?.decidedBy ?? ""]));
  return rows.map((row) => assetView(space, row, people));
}

export async function addAssets(space: Space, input: Input): Promise<Result<CampaignAsset[]>> {
  const category = text(input.category, 20) as AssetCategory;
  if (!ASSET_CATEGORIES.includes(category)) return fail("Pick where the upload belongs.");
  const files = Array.isArray(input.files) ? (input.files as Input[]).slice(0, 20) : [];
  if (!files.length) return fail("Add at least one file.");
  const caption = text(input.caption, 600);

  let payment: AssetDocument["payment"] = null;
  if (category === "payment") {
    const currency = isCurrency(input.currency) ? input.currency : currencyOf(space.campaign.fields);
    const paid = roundMoney(Number(input.amount), currency);
    if (!Number.isFinite(paid) || paid <= 0 || paid > 1e13) return fail("Enter the amount that was paid.");
    const payeeId = text(input.payeeId, 40);
    if (!memberIds(space).has(payeeId)) return fail("Pick who received the money. They confirm it here.");
    if (payeeId === space.viewer.id) return fail("The receiver confirms the payment, so pick someone else.");
    const paidOn = text(input.paidOn, 10);
    if (paidOn && !/^\d{4}-\d{2}-\d{2}$/.test(paidOn)) return fail("Pick a valid payment date.");
    payment = {
      amount: paid,
      currency,
      paidOn,
      reference: text(input.reference, 120),
      payeeId,
      status: "pending",
      decidedBy: "",
      decidedAt: null,
      decisionNote: "",
    };
    if (files.length > 3) return fail("Attach up to 3 files for one payment.");
  }

  const now = new Date();
  const docs: AssetDocument[] = [];
  for (const file of files) {
    const url = text(file.url, 600);
    if (!cloudUrl(url)) return fail("Upload the files first.");
    const mime = text(file.mime, 120);
    const kind = kindOf(mime);
    if (category === "work" && kind === "file") return fail("Work in progress takes images and videos. Put other files in Files.");
    docs.push({
      campaignId: space.id,
      category,
      kind,
      url,
      name: text(file.name, 200) || "file",
      size: Math.max(0, Math.round(Number(file.size) || 0)),
      mime,
      caption,
      uploaderId: space.viewer.id,
      payment: payment ? { ...payment } : null,
      createdAt: now,
    });
  }
  /* One payment = one record, with the extra files as more pages of its proof. */
  const toInsert = payment ? [{ ...docs[0], extras: docs.slice(1).map(({ url, name, mime, size }) => ({ url, name, mime, size })) }] : docs;
  const result = await (await assets()).insertMany(toInsert);
  const saved = toInsert.map((doc, index) => ({ ...doc, _id: result.insertedIds[index] }));

  if (payment) {
    const people = await peopleMap([payment.payeeId]);
    await logAction(space, "payment", `uploaded proof of a ${moneyText(payment.amount, payment.currency)} payment to ${people.get(payment.payeeId)?.username ?? "a member"}`, "media");
    void notifyDirect(
      space.viewer.id,
      payment.payeeId,
      `I uploaded proof of a ${moneyText(payment.amount, payment.currency)} payment to you in ${campaignName(space)}. Please confirm you received it.\n${dashboardLink(space, "media")}`,
    );
  } else {
    const noun = category === "file" ? "file" : category === "proof" ? "confirmation" : "photo/video";
    await logAction(space, category === "file" ? "file" : "media", `uploaded ${saved.length} ${noun}${saved.length === 1 ? "" : "s"}${saved.length === 1 ? ` “${saved[0].name}”` : ""}`, category === "file" ? "files" : "media");
  }
  const people = await peopleMap([space.viewer.id, payment?.payeeId ?? ""]);
  return { ok: true, value: saved.map((doc) => assetView(space, doc, people)) };
}

/** The payee confirms or disputes a payment: { decision: "confirm" | "dispute", note }. */
export async function decidePayment(space: Space, assetId: string, input: Input): Promise<Result<CampaignAsset>> {
  const _id = objectId(assetId);
  const collection = await assets();
  const doc = _id ? await collection.findOne({ _id, campaignId: space.id, category: "payment" }) : null;
  if (!doc?.payment) return fail("We couldn't find this payment.", 404);
  if (doc.payment.payeeId !== space.viewer.id) return fail("Only the person who received the money can confirm it.", 403);
  if (doc.payment.status === "confirmed") return fail("This payment is already confirmed.", 409);
  const decision = input.decision === "dispute" ? "disputed" : input.decision === "confirm" ? "confirmed" : null;
  if (!decision) return fail("Choose confirm or dispute.");
  const note = text(input.note, 600);
  if (decision === "disputed" && note.length < 5) return fail("Say what is wrong so the payer can fix it.");
  const payment = { ...doc.payment, status: decision as PaymentStatus, decidedBy: space.viewer.id, decidedAt: new Date(), decisionNote: note };
  await collection.updateOne({ _id: doc._id }, { $set: { payment } });
  const amount = moneyText(payment.amount, payment.currency);
  await logAction(space, "payment", decision === "confirmed" ? `confirmed receiving ${amount}` : `disputed a ${amount} payment: “${note}”`, "media");
  void notifyDirect(
    space.viewer.id,
    doc.uploaderId,
    decision === "confirmed"
      ? `I confirmed receiving ${amount} in ${campaignName(space)}. Thank you!`
      : `I could not confirm the ${amount} payment in ${campaignName(space)}: ${note}\n${dashboardLink(space, "media")}`,
  );
  const people = await peopleMap([doc.uploaderId, payment.payeeId]);
  return { ok: true, value: assetView(space, { ...doc, payment }, people) };
}

export async function deleteAsset(space: Space, assetId: string): Promise<Result<null>> {
  const _id = objectId(assetId);
  const collection = await assets();
  const doc = _id ? await collection.findOne({ _id, campaignId: space.id }) : null;
  if (!doc) return fail("We couldn't find this upload.", 404);
  if (!(space.lead || doc.uploaderId === space.viewer.id)) return fail("Only the uploader or a Campaign Lead can delete this.", 403);
  if (doc.payment?.status === "confirmed") return fail("A confirmed payment stays as a record for both sides.", 409);
  await collection.deleteOne({ _id: doc._id });
  void releaseMedia([doc.url, ...(doc.extras ?? []).map((item) => item.url)]).catch(() => undefined);
  await logAction(
    space,
    doc.payment ? "payment" : doc.category === "file" ? "file" : "media",
    doc.payment ? `deleted an unconfirmed ${moneyText(doc.payment.amount, doc.payment.currency)} payment proof` : `deleted “${doc.name}”`,
    doc.category === "file" ? "files" : "media",
  );
  return { ok: true, value: null };
}

/* ------------------------------------------------------------------ */
/* Creator deliverables                                                */
/* ------------------------------------------------------------------ */

export function canSubmit(space: Space) {
  return space.me.origin === "kol" || space.me.origin === "agency" || space.lead;
}

function canReview(space: Space, doc: DeliverableDocument) {
  if (doc.creatorId === space.viewer.id) return false;
  return space.lead || space.me.origin === "brand" || space.me.origin === "agency";
}

function deliverableView(space: Space, doc: DeliverableDocument, people: Map<string, PersonRef>): Deliverable {
  const counts = new Map<string, string[]>();
  for (const reaction of doc.reactions) counts.set(reaction.emoji, [...(counts.get(reaction.emoji) ?? []), reaction.userId]);
  const latestByReviewer = new Map<string, DeliverableDocument["reviews"][number]>();
  for (const review of doc.reviews) latestByReviewer.set(review.reviewerId, review);
  const ratings = [...latestByReviewer.values()].map((review) => review.rating).filter((value): value is number => typeof value === "number");
  const mine = doc.creatorId === space.viewer.id;
  return {
    id: String(doc._id),
    title: doc.title,
    description: doc.description,
    caption: doc.caption,
    hashtags: doc.hashtags,
    dueDate: doc.dueDate,
    publishedAt: doc.publishedAt,
    links: doc.links,
    attachments: doc.attachments,
    metrics: doc.metrics,
    metricsUpdatedAt: doc.metricsUpdatedAt ? doc.metricsUpdatedAt.toISOString() : "",
    status: doc.status,
    version: doc.version,
    creator: people.get(doc.creatorId) ?? null,
    reviews: doc.reviews.map((review) => ({
      id: review.id,
      reviewer: people.get(review.reviewerId) ?? null,
      decision: review.decision,
      rating: review.rating,
      note: review.note,
      version: review.version,
      at: review.at.toISOString(),
    })),
    comments: doc.comments.map((comment) => ({
      id: comment.id,
      author: people.get(comment.authorId) ?? null,
      text: comment.text,
      at: comment.at.toISOString(),
      canDelete: comment.authorId === space.viewer.id || space.lead,
    })),
    reactions: REACTIONS.filter((emoji) => counts.has(emoji)).map((emoji) => {
      const ids = counts.get(emoji)!;
      return { emoji, count: ids.length, mine: ids.includes(space.viewer.id), people: ids.map((id) => people.get(id)?.username ?? "someone") };
    }),
    averageRating: ratings.length ? Math.round((ratings.reduce((sum, value) => sum + value, 0) / ratings.length) * 10) / 10 : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    canEdit: mine,
    canReview: canReview(space, doc),
    canDelete: space.lead || (mine && doc.status !== "approved" && doc.status !== "published"),
  };
}

function deliverablePeople(docs: DeliverableDocument[]) {
  return docs.flatMap((doc) => [
    doc.creatorId,
    ...doc.reviews.map((review) => review.reviewerId),
    ...doc.comments.map((comment) => comment.authorId),
    ...doc.reactions.map((reaction) => reaction.userId),
  ]);
}

export async function listDeliverables(space: Space): Promise<{ items: Deliverable[]; canSubmit: boolean }> {
  const rows = await (await deliverables()).find({ campaignId: space.id }).sort({ updatedAt: -1 }).limit(500).toArray();
  const people = await peopleMap(deliverablePeople(rows));
  return { items: rows.map((row) => deliverableView(space, row, people)), canSubmit: canSubmit(space) };
}

function parseLinks(value: unknown): DeliverableLink[] | string {
  const list = Array.isArray(value) ? (value as Input[]) : [];
  const out: DeliverableLink[] = [];
  for (const item of list.slice(0, DELIVERABLE_LIMITS.links)) {
    const url = text(item?.url, 600);
    if (!url) continue;
    if (!isUrl(url)) return `“${url.slice(0, 40)}” is not a full link. Start it with https://`;
    const kind = (Object.keys(LINK_KIND_LABEL).includes(String(item.kind)) ? item.kind : "other") as DeliverableLinkKind;
    out.push({ kind, url, label: text(item.label, DELIVERABLE_LIMITS.linkLabel) });
  }
  return out;
}

function parseAttachments(value: unknown): DeliverableAttachment[] | string {
  const list = Array.isArray(value) ? (value as Input[]) : [];
  const out: DeliverableAttachment[] = [];
  for (const item of list.slice(0, DELIVERABLE_LIMITS.attachments)) {
    const url = text(item?.url, 600);
    if (!cloudUrl(url)) return "Upload the files first.";
    const mime = text(item.mime, 120);
    out.push({
      kind: mime.startsWith("image/") ? "image" : mime.startsWith("video/") ? "video" : "file",
      url,
      name: text(item.name, 200) || "file",
      size: Math.max(0, Math.round(Number(item.size) || 0)),
      mime,
    });
  }
  return out;
}

function parseMetrics(value: unknown): DeliverableMetrics {
  const input = (value && typeof value === "object" ? value : {}) as Input;
  const out: DeliverableMetrics = {};
  for (const key of METRIC_KEYS) {
    const number = Number(input[key]);
    if (input[key] !== "" && input[key] !== null && input[key] !== undefined && Number.isFinite(number) && number >= 0) out[key] = Math.round(number);
  }
  return out;
}

const CONTENT_KEYS = ["title", "description", "caption", "hashtags", "attachments"] as const;

function parseDeliverable(input: Input, existing?: DeliverableDocument): Result<Partial<DeliverableDocument>> {
  const pick = <K extends keyof DeliverableDocument>(key: K, parse: (value: unknown) => DeliverableDocument[K]): DeliverableDocument[K] | undefined =>
    key in input ? parse(input[key as string]) : existing ? existing[key] : undefined;
  const title = pick("title", (value) => text(value, DELIVERABLE_LIMITS.title)) ?? "";
  if (!title) return fail("Give the deliverable a title.");
  const links = "links" in input ? parseLinks(input.links) : existing?.links ?? [];
  if (typeof links === "string") return fail(links);
  const attachments = "attachments" in input ? parseAttachments(input.attachments) : existing?.attachments ?? [];
  if (typeof attachments === "string") return fail(attachments);
  if (!attachments.length && !links.length) return fail("Add the content: upload files or paste a link (for large videos, a Drive or YouTube link works).");
  const dueDate = pick("dueDate", (value) => text(value, 10)) ?? "";
  const publishedAt = pick("publishedAt", (value) => text(value, 10)) ?? "";
  for (const day of [dueDate, publishedAt]) if (day && !/^\d{4}-\d{2}-\d{2}$/.test(day)) return fail("Pick a valid date.");
  return {
    ok: true,
    value: {
      title,
      description: pick("description", (value) => text(value, DELIVERABLE_LIMITS.description)) ?? "",
      caption: pick("caption", (value) => text(value, DELIVERABLE_LIMITS.caption)) ?? "",
      hashtags: pick("hashtags", (value) => text(value, DELIVERABLE_LIMITS.hashtags)) ?? "",
      dueDate,
      publishedAt,
      links,
      attachments,
    },
  };
}

async function oneDeliverable(space: Space, doc: DeliverableDocument) {
  return deliverableView(space, doc, await peopleMap(deliverablePeople([doc])));
}

async function notifyLeads(space: Space, message: string) {
  for (const member of space.campaign.members) {
    if (member.role === "lead" && member.userId !== space.viewer.id) void notifyDirect(space.viewer.id, member.userId, message);
  }
}

export async function createDeliverable(space: Space, input: Input): Promise<Result<Deliverable>> {
  if (!canSubmit(space)) return fail("Creators and agencies post their content here. Brand teams review it.", 403);
  const parsed = parseDeliverable(input);
  if (!parsed.ok) return parsed;
  const now = new Date();
  const doc: DeliverableDocument = {
    ...(parsed.value as Omit<DeliverableDocument, "campaignId">),
    campaignId: space.id,
    creatorId: space.viewer.id,
    metrics: parseMetrics(input.metrics),
    metricsUpdatedAt: input.metrics ? now : null,
    status: "submitted",
    version: 1,
    reviews: [],
    comments: [],
    reactions: [],
    createdAt: now,
    updatedAt: now,
  };
  const result = await (await deliverables()).insertOne(doc);
  const saved = { ...doc, _id: result.insertedId };
  await logAction(space, "deliverable", `submitted “${doc.title}” for review`, "deliverables");
  await notifyLeads(space, `I submitted “${doc.title}” for review in ${campaignName(space)}.\n${dashboardLink(space, "deliverables")}`);
  return { ok: true, value: await oneDeliverable(space, saved) };
}

/**
 * PATCH actions on one deliverable:
 *  - { action: "edit", ...fields }     the creator; content changes send it back for review as a new version
 *  - { action: "metrics", metrics }    the creator records results
 *  - { action: "publish", publishedAt, links } the creator marks approved content as live
 *  - { action: "review", decision, rating, note }
 *  - { action: "comment", text } / { action: "uncomment", commentId }
 *  - { action: "react", emoji }
 */
export async function actOnDeliverable(space: Space, itemId: string, input: Input): Promise<Result<Deliverable>> {
  const _id = objectId(itemId);
  const collection = await deliverables();
  const doc = _id ? await collection.findOne({ _id, campaignId: space.id }) : null;
  if (!doc) return fail("We couldn't find this deliverable.", 404);
  const mine = doc.creatorId === space.viewer.id;
  const now = new Date();
  const action = text(input.action, 20);
  let next: DeliverableDocument = { ...doc };

  if (action === "edit") {
    if (!mine) return fail("Only the creator can edit their content.", 403);
    const parsed = parseDeliverable(input, doc);
    if (!parsed.ok) return parsed;
    next = { ...doc, ...parsed.value, updatedAt: now } as DeliverableDocument;
    const changed = CONTENT_KEYS.some((key) => JSON.stringify(next[key]) !== JSON.stringify(doc[key]));
    if (changed && doc.status !== "submitted") {
      next.version = doc.version + 1;
      next.status = "submitted";
      await logAction(space, "deliverable", `sent version ${next.version} of “${next.title}” for review`, "deliverables");
      await notifyLeads(space, `I updated “${next.title}” (version ${next.version}) in ${campaignName(space)}. Please review it.\n${dashboardLink(space, "deliverables")}`);
    } else {
      await logAction(space, "deliverable", `edited “${next.title}”`, "deliverables");
    }
  } else if (action === "metrics") {
    if (!mine) return fail("Only the creator can update the results.", 403);
    next = { ...doc, metrics: parseMetrics(input.metrics), metricsUpdatedAt: now, updatedAt: now };
    await logAction(space, "deliverable", `updated the results of “${doc.title}”`, "deliverables");
  } else if (action === "publish") {
    if (!mine) return fail("Only the creator can mark their content as live.", 403);
    if (doc.status !== "approved" && doc.status !== "published") return fail("Content goes live after it is approved.", 409);
    const links = "links" in input ? parseLinks(input.links) : doc.links;
    if (typeof links === "string") return fail(links);
    if (!links.some((link) => link.kind === "post")) return fail("Add the link to the published post.");
    const publishedAt = text(input.publishedAt, 10) || now.toISOString().slice(0, 10);
    next = { ...doc, links, publishedAt, status: "published", updatedAt: now };
    await logAction(space, "deliverable", `marked “${doc.title}” as live`, "deliverables");
    await notifyLeads(space, `“${doc.title}” is live.\n${links.find((link) => link.kind === "post")?.url ?? ""}`);
  } else if (action === "review") {
    if (!canReview(space, doc)) return fail("Brand and agency members review content. Creators can't review their own.", 403);
    if (doc.status === "published") return fail("This content is already live.", 409);
    const decision = (["approve", "changes", "reject"] as const).find((item) => item === input.decision);
    if (!decision) return fail("Choose approve, ask for changes, or don't approve.");
    const rating = input.rating === null || input.rating === undefined || input.rating === "" ? null : Math.round(Number(input.rating));
    if (rating !== null && !(rating >= 1 && rating <= 5)) return fail("Rate from 1 to 5 stars.");
    const note = text(input.note, DELIVERABLE_LIMITS.reviewNote);
    if (decision !== "approve" && note.length < 5) return fail("Tell the creator what to change.");
    next = {
      ...doc,
      reviews: [...doc.reviews, { id: randomUUID(), reviewerId: space.viewer.id, decision, rating, note, version: doc.version, at: now }],
      status: decision === "approve" ? "approved" : decision === "changes" ? "changes" : "rejected",
      updatedAt: now,
    };
    const words = decision === "approve" ? "approved" : decision === "changes" ? "asked for changes on" : "did not approve";
    await logAction(space, "deliverable", `${words} “${doc.title}” (version ${doc.version})${rating ? ` · ${rating}★` : ""}`, "deliverables");
    void notifyDirect(
      space.viewer.id,
      doc.creatorId,
      `I ${words} “${doc.title}” in ${campaignName(space)}.${note ? `\n“${note}”` : ""}\n${dashboardLink(space, "deliverables")}`,
    );
  } else if (action === "comment") {
    const line = text(input.text, DELIVERABLE_LIMITS.comment);
    if (!line) return fail("Write a comment first.");
    next = { ...doc, comments: [...doc.comments, { id: randomUUID(), authorId: space.viewer.id, text: line, at: now }] };
    await logAction(space, "deliverable", `commented on “${doc.title}”`, "deliverables");
    if (!mine) void notifyDirect(space.viewer.id, doc.creatorId, `New comment on “${doc.title}”: “${line.slice(0, 200)}”\n${dashboardLink(space, "deliverables")}`);
  } else if (action === "uncomment") {
    const comment = doc.comments.find((item) => item.id === input.commentId);
    if (!comment) return fail("We couldn't find this comment.", 404);
    if (!(comment.authorId === space.viewer.id || space.lead)) return fail("You can only delete your own comments.", 403);
    next = { ...doc, comments: doc.comments.filter((item) => item.id !== comment.id) };
  } else if (action === "react") {
    const emoji = (REACTIONS as readonly string[]).find((item) => item === input.emoji);
    if (!emoji) return fail("Pick a reaction.");
    const had = doc.reactions.some((item) => item.userId === space.viewer.id && item.emoji === emoji);
    next = {
      ...doc,
      reactions: had ? doc.reactions.filter((item) => !(item.userId === space.viewer.id && item.emoji === emoji)) : [...doc.reactions, { userId: space.viewer.id, emoji }],
    };
  } else {
    return fail("Unknown action.", 400);
  }

  await collection.replaceOne({ _id: doc._id }, next);
  if (action === "edit") {
    const kept = new Set(next.attachments.map((item) => item.url));
    const dropped = doc.attachments.map((item) => item.url).filter((url) => !kept.has(url));
    if (dropped.length) void releaseMedia(dropped).catch(() => undefined);
  }
  /* The brand's yes sends the money it put aside. An agency's yes does not spend the brand's money. */
  if (action === "review" && next.status === "approved" && space.me.origin === "brand") {
    await (await import("@/lib/db/billing")).releaseOnApproval(space, doc.creatorId, String(doc._id));
  }
  return { ok: true, value: await oneDeliverable(space, next) };
}

export async function deleteDeliverable(space: Space, itemId: string): Promise<Result<null>> {
  const _id = objectId(itemId);
  const collection = await deliverables();
  const doc = _id ? await collection.findOne({ _id, campaignId: space.id }) : null;
  if (!doc) return fail("We couldn't find this deliverable.", 404);
  const mine = doc.creatorId === space.viewer.id;
  if (!(space.lead || (mine && doc.status !== "approved" && doc.status !== "published"))) {
    return fail("Approved or live content stays as a record. Ask a Campaign Lead to remove it.", 403);
  }
  await collection.deleteOne({ _id: doc._id });
  void releaseMedia(doc.attachments.map((item) => item.url)).catch(() => undefined);
  await logAction(space, "deliverable", `deleted “${doc.title}”`, "deliverables");
  return { ok: true, value: null };
}

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */

export async function workspaceOverview(space: Space): Promise<WorkspaceOverview> {
  const now = new Date();
  const soon = new Date(now.getTime() + 14 * 86_400_000);
  const db = await getDatabase();
  const [applied, owed, payouts, delivery, todoDocs, eventDocs, noteCount, assetRows, files, log] = await Promise.all([
    space.lead ? db.collection("campaign_applications").countDocuments({ campaignId: space.id, status: "pending" }) : 0,
    space.lead ? import("@/lib/db/creator-fees").then(({ owedCreators }) => owedCreators(space.id)) : 0,
    /* Same view as the payments tab: the brand sees all of them, everyone else their own. */
    import("@/lib/db/billing").then(({ listPayouts }) => listPayouts(space)),
    (await deliverables()).find({ campaignId: space.id }).project<Pick<DeliverableDocument, "_id" | "title" | "status" | "creatorId" | "reviews" | "version">>({ title: 1, status: 1, creatorId: 1, reviews: 1, version: 1 }).toArray(),
    (await plannerCollections.todos()).find({ campaignId: space.id }).toArray(),
    (await plannerCollections.events()).find({ campaignId: space.id, end: { $gte: now } }).sort({ start: 1 }).limit(200).toArray(),
    (await plannerCollections.notes()).countDocuments({ campaignId: space.id }),
    (await assets()).find({ campaignId: space.id }).project<Pick<AssetDocument, "_id" | "category" | "payment" | "uploaderId">>({ category: 1, payment: 1, uploaderId: 1 }).toArray(),
    listDocuments(space.viewer.id, { campaignId: space.id }),
    listLog(space, { limit: 12 }),
  ]);

  const open = todoDocs.filter((todo) => !todo.done);
  const overdue = open.filter((todo) => todo.dueAt && todo.dueAt < now);
  const payments = assetRows.filter((row) => row.payment);
  const contracts = files.filter((file) => file.kind === "contract");
  const attention: AttentionItem[] = [];
  const reviewer = space.lead || space.me.origin === "brand" || space.me.origin === "agency";

  if (applied) {
    attention.push({ id: `a-${space.id}`, tab: "members", tone: "info", title: `${applied} ${applied === 1 ? "application" : "applications"} to answer`, detail: "People want to join this campaign" });
  }
  if (owed) {
    attention.push({ id: `f-${space.id}`, tab: "fees", tone: owed >= MAX_UNPAID_CREATORS ? "danger" : "warn", title: `Pay Collabo ${moneyText(owed * CREATOR_FEE, PLAN_CURRENCY)} for ${owed} creator${owed === 1 ? "" : "s"}`, detail: owed >= MAX_UNPAID_CREATORS ? "Nobody can be invited or approved until this is paid" : `Invitations stop at ${MAX_UNPAID_CREATORS} unpaid creators` });
  }
  for (const file of contracts.filter((item) => item.needsMySignature)) {
    attention.push({ id: `c-${file.id}`, tab: "contracts", tone: "danger", title: `Sign “${file.title}”`, detail: "Waiting for your signature" });
  }
  for (const row of payments.filter((item) => item.payment!.payeeId === space.viewer.id && item.payment!.status === "pending")) {
    attention.push({ id: `p-${row._id}`, tab: "media", tone: "warn", title: `Confirm a ${moneyText(row.payment!.amount, row.payment!.currency)} payment`, detail: "Check your account, then confirm or dispute it" });
  }
  for (const item of delivery) {
    const mine = item.creatorId === space.viewer.id;
    if (reviewer && !mine && item.status === "submitted") {
      const reviewed = item.reviews.some((review) => review.reviewerId === space.viewer.id && review.version === item.version);
      if (!reviewed) attention.push({ id: `d-${item._id}`, tab: "deliverables", tone: "info", title: `Review “${item.title}”`, detail: `Version ${item.version} is waiting for review` });
    }
    if (mine && (item.status === "changes" || item.status === "rejected")) {
      attention.push({ id: `d-${item._id}`, tab: "deliverables", tone: "warn", title: `Update “${item.title}”`, detail: item.status === "changes" ? "Changes were requested" : "It was not approved" });
    }
    if (mine && item.status === "approved") {
      attention.push({ id: `d-${item._id}`, tab: "deliverables", tone: "ok", title: `Publish “${item.title}”`, detail: "Approved — add the live post link when it is up" });
    }
  }
  for (const todo of open.filter((item) => item.assigneeId === space.viewer.id).slice(0, 6)) {
    const late = todo.dueAt && todo.dueAt < now;
    attention.push({ id: `t-${todo._id}`, tab: "todos", tone: late ? "danger" : "muted", title: todo.title, detail: late ? "Overdue to-do assigned to you" : "To-do assigned to you" });
  }

  const upcomingDocs = eventDocs.filter((event) => event.start <= soon).slice(0, 5);
  const people = await peopleMap(upcomingDocs.map((event) => event.userId));

  return {
    counts: {
      deliverables: delivery.length,
      awaitingReview: delivery.filter((item) => item.status === "submitted").length,
      approved: delivery.filter((item) => item.status === "approved").length,
      live: delivery.filter((item) => item.status === "published").length,
      openTodos: open.length,
      overdueTodos: overdue.length,
      upcomingEvents: eventDocs.length,
      notes: noteCount,
      files: files.filter((file) => file.kind !== "contract").length + assetRows.filter((row) => row.category === "file").length,
      media: assetRows.filter((row) => row.category === "work" || row.category === "proof").length,
      /* Money released through Collabo counts as paid, held money as waiting. */
      paymentsConfirmed: payments.filter((row) => row.payment!.status === "confirmed").length + payouts.filter((item) => item.status === "released").length,
      paymentsPending: payments.filter((row) => row.payment!.status !== "confirmed").length + payouts.filter((item) => item.status === "held").length,
      paidTotal: payments.filter((row) => row.payment!.status === "confirmed" && row.payment!.currency === currencyOf(space.campaign.fields)).reduce((sum, row) => sum + row.payment!.amount, 0)
        + payouts.filter((item) => item.status === "released" && item.currency === currencyOf(space.campaign.fields)).reduce((sum, item) => sum + item.amount, 0),
      contractsSigned: contracts.filter((file) => file.contractStatus === "signed").length,
      contractsWaiting: contracts.filter((file) => file.contractStatus === "sent").length,
    },
    attention: attention.slice(0, 12),
    upcoming: upcomingDocs.map((event) => shared(space, "events", event, people) as SharedEvent),
    log,
  };
}
