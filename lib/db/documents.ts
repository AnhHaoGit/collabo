import { createHash } from "node:crypto";
import { ObjectId, type Collection, type Filter } from "mongodb";
import { campaignIsPro } from "@/lib/db/plans";
import { getDatabase } from "@/lib/mongodb";
import { findCampaign, type CampaignDocument, type Viewer } from "@/lib/db/campaigns";
import { findCompanyById, type CompanyDocument } from "@/lib/db/companies";
import { findUsersByIds, type PublicUser } from "@/lib/db/users";
import { findConversation, sendMessage } from "@/lib/db/chats";
import { appUrl, notifyDirect } from "@/lib/db/notify";
import { contractEmail, sendMail } from "@/lib/mailer";
import type { CompanyRef, PersonRef } from "@/lib/campaign-types";
import {
  COLUMN_TYPES,
  cleanCellStyles,
  DOC_LIMITS,
  PAIR_META,
  contractMissing,
  contractTemplateHtml,
  emptyTerms,
  newId,
  templateHtml,
  templateSheet,
  TEMPLATES,
  type ChatShareView,
  type ColumnType,
  type ContractPartyView,
  type ContractStatus,
  type ContractTerms,
  type ContractView,
  type DocAccess,
  type DocKind,
  type DocumentSummary,
  type DocumentView,
  type PairType,
  type PartyKind,
  type PresenceView,
  type SheetData,
  type TemplateId,
} from "@/lib/doc-types";
import { DEFAULT_CURRENCY, currencyOf, isCurrency, roundMoney } from "@/lib/money";
import { zoneOf } from "@/lib/zone";

const COLLECTION = "documents";
const DAY = 24 * 60 * 60 * 1000;
const REMIND_EVERY = DAY;
const MAX_REMINDERS = 3;

type Signature = { name: string; title: string; signedAt: Date; hash: string };

type PartyDoc = {
  kind: PartyKind;
  companyId: string | null;
  userId: string | null;
  name: string;
  logoUrl: string;
  representativeId: string | null;
  representativeTitle: string;
  signature: Signature | null;
  viewedAt: Date | null;
  remindedAt: Date | null;
  reminders: number;
};

type ContractDoc = {
  pairType: PairType;
  status: ContractStatus;
  terms: ContractTerms;
  parties: [PartyDoc, PartyDoc];
  sentAt: Date | null;
  signedAt: Date | null;
  note: string;
  history: { at: Date; actorId: string; actorName: string; text: string }[];
};

type ChatShareDoc = { conversationId: string; name: string; access: DocAccess; sharedAt: Date; sharedBy: string };

export type DocumentDocument = {
  _id?: ObjectId;
  kind: DocKind;
  title: string;
  ownerId: string;
  html: string;
  sheet: SheetData | null;
  contract: ContractDoc | null;
  campaignId: string | null;
  campaignAccess: DocAccess | null;
  chatShares: ChatShareDoc[];
  rev: number;
  createdAt: Date;
  updatedAt: Date;
  updatedBy: string;
};

export type DocResult<T> = { ok: true; value: T } | { ok: false; error: string; status: number };
const fail = (error: string, status = 422): { ok: false; error: string; status: number } => ({ ok: false, error, status });

declare global {
  var _collaboDocIndexes: Promise<void> | undefined;
  var _collaboDocPresence: Map<string, Map<string, { at: number; user: PresenceView }>> | undefined;
}

async function collection(): Promise<Collection<DocumentDocument>> {
  const db = await getDatabase();
  const docs = db.collection<DocumentDocument>(COLLECTION);
  if (!global._collaboDocIndexes) {
    global._collaboDocIndexes = Promise.all([
      docs.createIndex({ ownerId: 1, updatedAt: -1 }),
      docs.createIndex({ campaignId: 1, updatedAt: -1 }),
      docs.createIndex({ "chatShares.conversationId": 1 }),
      docs.createIndex({ kind: 1, "contract.status": 1 }),
    ]).then(() => undefined);
  }
  await global._collaboDocIndexes;
  return docs;
}

/* ------------------------------------------------------------------ */
/* Cleaning input                                                      */
/* ------------------------------------------------------------------ */

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\u0000/g, "").slice(0, max) : "";
}

function int(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function isoDay(value: unknown): string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}

/**
 * Server-side safety net. The browser also re-cleans HTML with an allowlist
 * before showing it, so this only removes things that must never be stored.
 */
export function roughSanitize(html: string): string {
  return html
    .slice(0, DOC_LIMITS.html)
    .replace(/<\s*(script|style|iframe|object|embed|link|meta|base|form|input|button|textarea|select|svg|math)[\s\S]*?(<\s*\/\s*\1\s*>|$)/gi, "")
    .replace(/<\s*(script|style|iframe|object|embed|link|meta|base|form|input|button|textarea|select|svg|math)\b[^>]*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*("|')?\s*(javascript|data|vbscript):[^"'\s>]*\2?/gi, "");
}

const COLUMN_TYPE_VALUES = COLUMN_TYPES.map((item) => item.value);

export function cleanSheet(value: unknown): SheetData | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  if (!Array.isArray(input.columns) || !Array.isArray(input.rows)) return null;
  const columns = input.columns.slice(0, DOC_LIMITS.columns).map((raw) => {
    const item = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const type = COLUMN_TYPE_VALUES.includes(item.type as ColumnType) ? (item.type as ColumnType) : "text";
    return {
      id: text(item.id, 40) || newId("c"),
      name: text(item.name, DOC_LIMITS.columnName),
      type,
      width: int(item.width, 70, 480, 150),
      options: Array.isArray(item.options)
        ? [...new Set(item.options.map((option) => text(option, 40).trim()).filter(Boolean))].slice(0, DOC_LIMITS.statusOptions)
        : [],
    };
  });
  if (!columns.length) return null;
  const rows = input.rows.slice(0, DOC_LIMITS.rows).map((row) =>
    columns.map((_, index) => (Array.isArray(row) ? text(row[index], DOC_LIMITS.cell) : "")),
  );
  return { columns, rows, frozen: int(input.frozen, 0, 3, 0), styles: cleanCellStyles(input.styles, rows.length, columns.length), ...(isCurrency(input.currency) ? { currency: input.currency } : {}) };
}

export function cleanTerms(value: unknown, fallback: ContractTerms, currency: string): ContractTerms {
  if (!value || typeof value !== "object") return fallback;
  const input = value as Record<string, unknown>;
  const deliverables = Array.isArray(input.deliverables)
    ? input.deliverables.slice(0, DOC_LIMITS.deliverables).map((raw) => {
        const item = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
        return {
          id: text(item.id, 40) || newId("d"),
          platform: text(item.platform, 40),
          format: text(item.format, 40),
          quantity: int(item.quantity, 0, 999, 1),
          dueDate: isoDay(item.dueDate),
          notes: text(item.notes, 300),
        };
      })
    : fallback.deliverables;
  const payments = Array.isArray(input.payments)
    ? input.payments.slice(0, DOC_LIMITS.payments).map((raw) => {
        const item = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
        return {
          id: text(item.id, 40) || newId("p"),
          label: text(item.label, 80),
          percent: int(item.percent, 0, 100, 0),
          dueDate: isoDay(item.dueDate),
        };
      })
    : fallback.payments;
  const typed = input.fee === null || input.fee === "" ? null : Number(input.fee);
  const fee = typed === null ? null : Number.isFinite(typed) ? roundMoney(Math.max(0, Math.min(typed, 100_000_000_000)), currency) : 0;
  return {
    startDate: isoDay(input.startDate),
    endDate: isoDay(input.endDate),
    deliverables,
    fee,
    vatIncluded: input.vatIncluded === true,
    payments,
    paymentDays: int(input.paymentDays, 0, 120, 15),
    usageMonths: int(input.usageMonths, 0, 60, 0),
    usageChannels: text(input.usageChannels, 200),
    exclusivityDays: int(input.exclusivityDays, 0, 730, 0),
    exclusivityScope: text(input.exclusivityScope, 200),
    revisions: int(input.revisions, 0, 10, 2),
    approvalDays: int(input.approvalDays, 0, 30, 2),
    rules: text(input.rules, DOC_LIMITS.text),
    kpis: text(input.kpis, DOC_LIMITS.text),
    cancellation: text(input.cancellation, DOC_LIMITS.text),
  };
}

/* ------------------------------------------------------------------ */
/* People and access                                                   */
/* ------------------------------------------------------------------ */

function personRef(user: PublicUser): PersonRef {
  return { id: user.id, username: user.username, avatarUrl: user.avatarUrl, role: user.role ?? "" };
}

export async function peopleMap(ids: string[]): Promise<Map<string, PersonRef>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map();
  const users = await findUsersByIds(unique);
  return new Map(users.map((user) => [user.id, personRef(user)]));
}

function isMember(campaign: CampaignDocument | null, userId: string): boolean {
  return Boolean(campaign?.members.some((member) => member.userId === userId));
}

/** People who speak for one side: the KOL, or that company's people in the campaign. */
function sidePeople(party: Pick<PartyDoc, "kind" | "companyId" | "userId">, campaign: CampaignDocument, company: CompanyDocument | null): string[] {
  if (party.kind === "kol") return party.userId && isMember(campaign, party.userId) ? [party.userId] : [];
  if (!company) return [];
  const companyIds = new Set(company.members.map((member) => member.userId));
  return campaign.members.filter((member) => companyIds.has(member.userId)).map((member) => member.userId);
}

type ContractContext = {
  campaign: CampaignDocument;
  companies: [CompanyDocument | null, CompanyDocument | null];
  people: [string[], string[]];
};

async function contractContext(document: DocumentDocument, campaign?: CampaignDocument | null): Promise<ContractContext | null> {
  const contract = document.contract;
  if (!contract || !document.campaignId) return null;
  const found = campaign ?? (await findCampaign(document.campaignId));
  if (!found) return null;
  const companies = (await Promise.all(
    contract.parties.map((party) => (party.companyId ? findCompanyById(party.companyId) : Promise.resolve(null))),
  )) as [CompanyDocument | null, CompanyDocument | null];
  return {
    campaign: found,
    companies,
    people: [sidePeople(contract.parties[0], found, companies[0]), sidePeople(contract.parties[1], found, companies[1])],
  };
}

function sideOf(context: ContractContext, userId: string): 0 | 1 | null {
  if (context.people[0].includes(userId)) return 0;
  if (context.people[1].includes(userId)) return 1;
  return null;
}

async function conversationIdsOf(userId: string): Promise<Set<string>> {
  const db = await getDatabase();
  const docs = await db.collection("conversations").find({ memberIds: userId }).project<{ _id: ObjectId }>({ _id: 1 }).toArray();
  return new Set(docs.map((doc) => String(doc._id)));
}

async function campaignIdsOf(userId: string): Promise<string[]> {
  const db = await getDatabase();
  const docs = await db.collection("campaigns").find({ "members.userId": userId }).project<{ _id: ObjectId }>({ _id: 1 }).toArray();
  return docs.map((doc) => String(doc._id));
}

const rank = (access: DocAccess | null) => (access === "edit" ? 2 : access === "view" ? 1 : 0);
const best = (a: DocAccess | null, b: DocAccess | null): DocAccess | null => (rank(a) >= rank(b) ? a : b);

/** What the member may do with a doc or sheet. Contracts use contractAccess. */
async function plainAccess(document: DocumentDocument, userId: string, ctx?: { campaigns?: Set<string>; chats?: Set<string> }): Promise<DocAccess | null> {
  if (document.ownerId === userId) return "edit";
  let access: DocAccess | null = null;
  if (document.campaignId && document.campaignAccess) {
    const inCampaign = ctx?.campaigns ? ctx.campaigns.has(document.campaignId) : isMember(await findCampaign(document.campaignId), userId);
    if (inCampaign) access = best(access, document.campaignAccess);
  }
  if (document.chatShares.length) {
    const chats = ctx?.chats ?? (await conversationIdsOf(userId));
    for (const share of document.chatShares) if (chats.has(share.conversationId)) access = best(access, share.access);
  }
  return access;
}

function contractAccess(document: DocumentDocument, context: ContractContext | null, userId: string): DocAccess | null {
  if (!context || !document.contract) return null;
  if (!isMember(context.campaign, userId)) return null;
  const side = sideOf(context, userId);
  if (side === null && document.ownerId !== userId) return null;
  const locked = document.contract.status === "signed" || document.contract.status === "void";
  return locked ? "view" : "edit";
}

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

function companyRef(company: CompanyDocument | null): CompanyRef | null {
  return company?._id ? { id: String(company._id), name: company.name, logoUrl: company.logoUrl } : null;
}

function contentHash(document: DocumentDocument): string {
  const contract = document.contract!;
  return createHash("sha256")
    .update(
      JSON.stringify({
        title: document.title,
        html: document.html,
        terms: contract.terms,
      }),
    )
    .digest("hex");
}

async function buildContractView(document: DocumentDocument, context: ContractContext, viewerId: string): Promise<ContractView> {
  const contract = document.contract!;
  const side = sideOf(context, viewerId);
  const locked = contract.status === "signed" || contract.status === "void";
  const people = await peopleMap([
    ...context.people.flat(),
    ...contract.parties.map((party) => party.representativeId ?? ""),
    ...contract.parties.map((party) => party.userId ?? ""),
  ]);
  const parties = contract.parties.map((party, index): ContractPartyView => {
    const mine = side === index;
    return {
      kind: party.kind,
      company: companyRef(context.companies[index]) ?? (party.companyId ? { id: party.companyId, name: party.name, logoUrl: party.logoUrl } : null),
      user: party.userId ? (people.get(party.userId) ?? null) : null,
      name: party.name,
      representative: party.representativeId ? (people.get(party.representativeId) ?? null) : null,
      representativeTitle: party.representativeTitle,
      signature: party.signature ? { name: party.signature.name, title: party.signature.title, signedAt: party.signature.signedAt.toISOString() } : null,
      viewedAt: party.viewedAt ? party.viewedAt.toISOString() : null,
      mine,
      candidates: party.kind === "kol" ? [] : context.people[index].map((id) => people.get(id)).filter((person): person is PersonRef => Boolean(person)),
      canChangeRep: party.kind !== "kol" && !locked && !party.signature && (mine || document.ownerId === viewerId),
    };
  }) as [ContractPartyView, ContractPartyView];

  const missing = contractMissing(contract.terms, parties);
  const myParty = side === null ? null : contract.parties[side];
  const iSign = Boolean(myParty && myParty.representativeId === viewerId);
  const canEdit = !locked && (side !== null || document.ownerId === viewerId);

  return {
    campaign: { id: String(context.campaign._id), name: context.campaign.fields.overview.name || "Untitled campaign", brand: { id: context.campaign.brandId, ...context.campaign.brandSnapshot }, currency: currencyOf(context.campaign.fields) },
    pairType: contract.pairType,
    status: contract.status,
    terms: contract.terms,
    parties,
    sentAt: contract.sentAt ? contract.sentAt.toISOString() : null,
    signedAt: contract.signedAt ? contract.signedAt.toISOString() : null,
    note: contract.note,
    history: contract.history.slice(-60).reverse().map((item) => ({ at: item.at.toISOString(), actor: item.actorName, text: item.text })),
    can: {
      edit: canEdit,
      send: canEdit && contract.status === "draft" && !missing.length,
      sign: contract.status === "sent" && iSign && !myParty?.signature,
      requestChanges: contract.status === "sent" && side !== null,
      withdraw: contract.status === "sent" && (side !== null || document.ownerId === viewerId),
      cancel: (contract.status === "draft" || contract.status === "sent") && document.ownerId === viewerId,
      amend: contract.status === "signed" && side !== null,
    },
    missing,
  };
}

function summaryBase(
  document: DocumentDocument,
  viewerId: string,
  access: DocAccess,
  owner: PersonRef | undefined,
  campaignName: string | null,
): DocumentSummary {
  const contract = document.contract;
  return {
    id: String(document._id),
    kind: document.kind,
    title: document.title || "Untitled",
    owner: owner ?? { id: document.ownerId, username: "Someone", avatarUrl: "", role: "" },
    mine: document.ownerId === viewerId,
    access,
    campaign: document.campaignId ? { id: document.campaignId, name: campaignName ?? "Campaign" } : null,
    campaignAccess: document.campaignAccess,
    sharedInChats: document.chatShares.length,
    contractStatus: contract?.status ?? null,
    pairType: contract?.pairType ?? null,
    needsMySignature: Boolean(
      contract && contract.status === "sent" && contract.parties.some((party) => party.representativeId === viewerId && !party.signature),
    ),
    updatedAt: document.updatedAt.toISOString(),
    createdAt: document.createdAt.toISOString(),
  };
}

async function campaignNames(ids: string[]): Promise<Map<string, string>> {
  const valid = [...new Set(ids)].filter((id) => ObjectId.isValid(id));
  if (!valid.length) return new Map();
  const db = await getDatabase();
  const docs = await db
    .collection("campaigns")
    .find({ _id: { $in: valid.map((id) => new ObjectId(id)) } })
    .project<{ _id: ObjectId; fields: { overview: { name: string } } }>({ "fields.overview.name": 1 })
    .toArray();
  return new Map(docs.map((doc) => [String(doc._id), doc.fields?.overview?.name || "Untitled campaign"]));
}

/* ------------------------------------------------------------------ */
/* Listing                                                             */
/* ------------------------------------------------------------------ */

export async function listDocuments(viewerId: string, options: { campaignId?: string } = {}): Promise<DocumentSummary[]> {
  const docs = await collection();
  const [campaignIds, chatIds] = await Promise.all([campaignIdsOf(viewerId), conversationIdsOf(viewerId)]);
  const campaignSet = new Set(campaignIds);

  let filter: Filter<DocumentDocument>;
  if (options.campaignId) {
    if (!campaignSet.has(options.campaignId)) return [];
    filter = {
      campaignId: options.campaignId,
      $or: [{ kind: "contract" }, { campaignAccess: { $in: ["view", "edit"] } }],
    };
  } else {
    filter = {
      $or: [
        { ownerId: viewerId },
        { kind: "contract", campaignId: { $in: campaignIds } },
        { campaignId: { $in: campaignIds }, campaignAccess: { $in: ["view", "edit"] } },
        { "chatShares.conversationId": { $in: [...chatIds] } },
      ],
    };
  }

  const found = await docs.find(filter).sort({ updatedAt: -1 }).limit(400).toArray();
  const campaignCache = new Map<string, CampaignDocument | null>();
  const out: { doc: DocumentDocument; access: DocAccess }[] = [];
  for (const doc of found) {
    let access: DocAccess | null;
    if (doc.kind === "contract") {
      const id = doc.campaignId ?? "";
      if (!campaignCache.has(id)) campaignCache.set(id, await findCampaign(id));
      access = contractAccess(doc, await contractContext(doc, campaignCache.get(id)), viewerId);
    } else {
      access = await plainAccess(doc, viewerId, { campaigns: campaignSet, chats: chatIds });
    }
    if (access) out.push({ doc, access });
  }
  const [owners, names] = await Promise.all([
    peopleMap(out.map((item) => item.doc.ownerId)),
    campaignNames(out.map((item) => item.doc.campaignId ?? "").filter(Boolean)),
  ]);
  return out.map(({ doc, access }) =>
    summaryBase(doc, viewerId, access, owners.get(doc.ownerId), doc.campaignId ? (names.get(doc.campaignId) ?? null) : null),
  );
}

/* ------------------------------------------------------------------ */
/* Load one                                                            */
/* ------------------------------------------------------------------ */

async function findDoc(id: string): Promise<DocumentDocument | null> {
  if (!ObjectId.isValid(id)) return null;
  return (await collection()).findOne({ _id: new ObjectId(id) });
}

type Loaded = { document: DocumentDocument; access: DocAccess; context: ContractContext | null };

async function load(id: string, viewerId: string): Promise<DocResult<Loaded>> {
  const document = await findDoc(id);
  if (!document) return fail("We couldn't find this file.", 404);
  if (document.kind === "contract") {
    const context = await contractContext(document);
    const access = contractAccess(document, context, viewerId);
    if (!access) return fail("Only the two sides of this contract can open it.", 403);
    return { ok: true, value: { document, access, context } };
  }
  const access = await plainAccess(document, viewerId);
  if (!access) return fail("This file is private.", 403);
  return { ok: true, value: { document, access, context: null } };
}

async function toView(loaded: Loaded, viewerId: string): Promise<DocumentView> {
  const { document, access, context } = loaded;
  const [owners, names] = await Promise.all([
    peopleMap([document.ownerId, document.updatedBy]),
    campaignNames(document.campaignId ? [document.campaignId] : []),
  ]);
  const summary = summaryBase(document, viewerId, access, owners.get(document.ownerId), document.campaignId ? (names.get(document.campaignId) ?? null) : null);
  const chats = document.ownerId === viewerId ? null : await conversationIdsOf(viewerId);
  return {
    ...summary,
    rev: document.rev,
    html: document.html,
    sheet: document.sheet,
    contract: context ? await buildContractView(document, context, viewerId) : null,
    chatShares: document.chatShares
      .filter((share) => !chats || chats.has(share.conversationId))
      .map((share): ChatShareView => ({ conversationId: share.conversationId, name: share.name, access: share.access, sharedAt: share.sharedAt.toISOString() })),
    updatedBy: owners.get(document.updatedBy)?.username ?? "",
  };
}

export async function getDocument(id: string, viewer: Viewer): Promise<DocResult<DocumentView>> {
  const loaded = await load(id, viewer.id);
  if (!loaded.ok) return loaded;
  const { document } = loaded.value;
  /* The first time a signer opens a contract waiting for them, mark it seen. */
  const contract = document.contract;
  if (contract && contract.status === "sent") {
    const index = contract.parties.findIndex((party) => party.representativeId === viewer.id && !party.viewedAt);
    if (index >= 0) {
      const now = new Date();
      contract.parties[index].viewedAt = now;
      await (await collection()).updateOne({ _id: document._id }, { $set: { [`contract.parties.${index}.viewedAt`]: now } });
    }
  }
  return { ok: true, value: await toView(loaded.value, viewer.id) };
}

/** Cheap polling: returns the full view only when someone else saved. */
export async function syncDocument(id: string, viewer: Viewer & { avatarUrl?: string }, knownRev: number): Promise<DocResult<{ rev: number; view: DocumentView | null; present: PresenceView[] }>> {
  const loaded = await load(id, viewer.id);
  if (!loaded.ok) return loaded;
  const presence = (global._collaboDocPresence ??= new Map());
  const room = presence.get(id) ?? new Map();
  room.set(viewer.id, { at: Date.now(), user: { id: viewer.id, username: viewer.username, avatarUrl: viewer.avatarUrl ?? "" } });
  presence.set(id, room);
  for (const [key, value] of room) if (Date.now() - value.at > 20_000) room.delete(key);
  const present = [...room.values()].map((value) => value.user).filter((user) => user.id !== viewer.id);
  const rev = loaded.value.document.rev;
  return { ok: true, value: { rev, view: rev !== knownRev ? await toView(loaded.value, viewer.id) : null, present } };
}

/* ------------------------------------------------------------------ */
/* Create                                                              */
/* ------------------------------------------------------------------ */

export async function createDocument(
  viewer: Viewer,
  input: { kind: unknown; template: unknown; title: unknown; campaignId: unknown; campaignAccess: unknown; fillFrom?: unknown },
): Promise<DocResult<string>> {
  const kind = input.kind === "sheet" ? "sheet" : input.kind === "doc" ? "doc" : null;
  if (!kind) return fail("Pick a doc or a sheet.");
  const template = TEMPLATES.find((item) => item.id === input.template && item.kind === kind)?.id ?? (kind === "doc" ? "blank-doc" : "blank-sheet");
  let campaignId: string | null = null;
  let campaignName = "";
  let products: string[] = [];
  let currency = DEFAULT_CURRENCY;
  const fill = (campaign: CampaignDocument) => {
    campaignName = campaign.fields.overview.name;
    currency = currencyOf(campaign.fields);
    products = campaign.fields.products.items.map((item) => item.name.trim()).filter(Boolean);
  };
  if (typeof input.campaignId === "string" && input.campaignId) {
    const campaign = await findCampaign(input.campaignId);
    if (!campaign || !isMember(campaign, viewer.id)) return fail("You can only post to campaigns you are part of.", 403);
    campaignId = String(campaign._id);
    fill(campaign);
  } else if (typeof input.fillFrom === "string" && input.fillFrom) {
    /* Uses the campaign's names but stays private. */
    const campaign = await findCampaign(input.fillFrom);
    if (!campaign || !isMember(campaign, viewer.id)) return fail("You can only use campaigns you are part of.", 403);
    fill(campaign);
  }
  const title =
    text(input.title, DOC_LIMITS.title).trim() ||
    (template.startsWith("blank") ? `Untitled ${kind}` : `${TEMPLATES.find((item) => item.id === template)?.title}${campaignName ? ` — ${campaignName}` : ""}`);
  const now = new Date();
  const result = await (await collection()).insertOne({
    kind,
    title: title.slice(0, DOC_LIMITS.title),
    ownerId: viewer.id,
    html: kind === "doc" ? templateHtml(template as TemplateId, campaignName, products, currency) : "",
    sheet: kind === "sheet" ? { ...templateSheet(template as TemplateId, products), currency } : null,
    contract: null,
    campaignId,
    campaignAccess: campaignId ? (input.campaignAccess === "view" ? "view" : "edit") : null,
    chatShares: [],
    rev: 1,
    createdAt: now,
    updatedAt: now,
    updatedBy: viewer.id,
  });
  if (campaignId) await logToCampaign(campaignId, viewer.id, `created ${kind === "sheet" ? "sheet" : "doc"} “${title}”`);
  return { ok: true, value: String(result.insertedId) };
}

type Side = { kind: PartyKind; companyId: string | null; userId: string | null; name: string; logoUrl: string; people: string[] };

/** Every side the member can speak for in this campaign, and who they can contract with. */
async function sidesIn(campaign: CampaignDocument, viewerId: string) {
  const brand = await findCompanyById(campaign.brandId);
  const agency = campaign.lockedAgencyId ? await findCompanyById(campaign.lockedAgencyId) : null;
  const brandSide: Side | null = brand
    ? { kind: "brand", companyId: campaign.brandId, userId: null, name: brand.name, logoUrl: brand.logoUrl, people: sidePeople({ kind: "brand", companyId: campaign.brandId, userId: null }, campaign, brand) }
    : null;
  const agencySide: Side | null = agency?._id
    ? { kind: "agency", companyId: String(agency._id), userId: null, name: agency.name, logoUrl: agency.logoUrl, people: sidePeople({ kind: "agency", companyId: String(agency._id), userId: null }, campaign, agency) }
    : null;
  const kolIds = campaign.members.filter((member) => member.origin === "kol").map((member) => member.userId);
  const kols = await peopleMap(kolIds);
  const kolSides: Side[] = kolIds
    .map((id) => kols.get(id))
    .filter((person): person is PersonRef => Boolean(person))
    .map((person) => ({ kind: "kol", companyId: null, userId: person.id, name: person.username, logoUrl: person.avatarUrl, people: [person.id] }));

  const pairs: { pairType: PairType; mine: Side; other: Side }[] = [];
  if (brandSide?.people.includes(viewerId)) {
    for (const kol of kolSides) pairs.push({ pairType: "brand_kol", mine: brandSide, other: kol });
    if (agencySide?.people.length) pairs.push({ pairType: "brand_agency", mine: brandSide, other: agencySide });
  }
  if (agencySide?.people.includes(viewerId)) {
    if (brandSide?.people.length) pairs.push({ pairType: "brand_agency", mine: agencySide, other: brandSide });
    for (const kol of kolSides) pairs.push({ pairType: "agency_kol", mine: agencySide, other: kol });
  }
  const meAsKol = kolSides.find((side) => side.userId === viewerId);
  if (meAsKol) {
    if (brandSide?.people.length) pairs.push({ pairType: "brand_kol", mine: meAsKol, other: brandSide });
    if (agencySide?.people.length) pairs.push({ pairType: "agency_kol", mine: meAsKol, other: agencySide });
  }
  return pairs;
}

export type ContractOption = {
  pairType: PairType;
  mine: { kind: PartyKind; id: string; name: string; logoUrl: string; signers: PersonRef[] };
  other: { kind: PartyKind; id: string; name: string; logoUrl: string; signers: PersonRef[] };
};

export async function contractOptions(viewerId: string, campaignId: string): Promise<DocResult<{ campaign: { id: string; name: string }; options: ContractOption[] }>> {
  const campaign = await findCampaign(campaignId);
  if (!campaign || !isMember(campaign, viewerId)) return fail("You are not part of this campaign.", 403);
  const pairs = await sidesIn(campaign, viewerId);
  const people = await peopleMap(pairs.flatMap((pair) => [...pair.mine.people, ...pair.other.people]));
  const pick = (ids: string[]) => ids.map((id) => people.get(id)).filter((person): person is PersonRef => Boolean(person));
  return {
    ok: true,
    value: {
      campaign: { id: campaignId, name: campaign.fields.overview.name || "Untitled campaign" },
      options: pairs.map((pair) => ({
        pairType: pair.pairType,
        mine: { kind: pair.mine.kind, id: pair.mine.companyId ?? pair.mine.userId ?? "", name: pair.mine.name, logoUrl: pair.mine.logoUrl, signers: pick(pair.mine.people) },
        other: { kind: pair.other.kind, id: pair.other.companyId ?? pair.other.userId ?? "", name: pair.other.name, logoUrl: pair.other.logoUrl, signers: pick(pair.other.people) },
      })),
    },
  };
}

/** Campaigns the member is part of, for pickers. */
export async function myCampaigns(viewerId: string): Promise<{ id: string; name: string; brand: string; status: string }[]> {
  const db = await getDatabase();
  const docs = await db
    .collection<CampaignDocument>("campaigns")
    .find({ "members.userId": viewerId, status: { $ne: "draft" } })
    .sort({ updatedAt: -1 })
    .limit(100)
    .toArray();
  return docs.map((doc) => ({ id: String(doc._id), name: doc.fields.overview.name || "Untitled campaign", brand: doc.brandSnapshot.name, status: doc.status }));
}

export async function createContract(
  viewer: Viewer,
  input: { campaignId: unknown; pairType: unknown; otherId: unknown; mySignerId: unknown; otherSignerId: unknown; title: unknown; blank: unknown },
): Promise<DocResult<string>> {
  if (typeof input.campaignId !== "string") return fail("Pick a campaign.");
  const campaign = await findCampaign(input.campaignId);
  if (!campaign || !isMember(campaign, viewer.id)) return fail("You are not part of this campaign.", 403);
  if (campaign.status === "draft" || campaign.status === "cancelled") return fail("This campaign can't take contracts right now.");
  const pairs = await sidesIn(campaign, viewer.id);
  const pair = pairs.find((item) => item.pairType === input.pairType && (item.other.companyId ?? item.other.userId) === input.otherId);
  if (!pair) return fail("You can't make a contract with this side in this campaign.");

  const signer = (side: Side, wanted: unknown, fallback: string | null) => {
    if (side.kind === "kol") return side.userId;
    if (typeof wanted === "string" && side.people.includes(wanted)) return wanted;
    return fallback && side.people.includes(fallback) ? fallback : (side.people[0] ?? null);
  };
  const mySigner = signer(pair.mine, input.mySignerId, viewer.id);
  const otherSigner = signer(pair.other, input.otherSignerId, null);
  if (!mySigner || !otherSigner) return fail("Both sides need someone in the campaign who can sign.");

  const [firstKind] = PAIR_META[pair.pairType].kinds;
  const ordered = pair.mine.kind === firstKind ? [pair.mine, pair.other] : [pair.other, pair.mine];
  const party = (side: Side): PartyDoc => ({
    kind: side.kind,
    companyId: side.companyId,
    userId: side.userId,
    name: side.name,
    logoUrl: side.logoUrl,
    representativeId: side === pair.mine ? mySigner : otherSigner,
    representativeTitle: "",
    signature: null,
    viewedAt: null,
    remindedAt: null,
    reminders: 0,
  });
  const timeline = campaign.fields.timeline;
  const now = new Date();
  const campaignName = campaign.fields.overview.name || "Campaign";
  const title = text(input.title, DOC_LIMITS.title).trim() || `${ordered[0].name} × ${ordered[1].name} — ${campaignName}`;
  const result = await (await collection()).insertOne({
    kind: "contract",
    title: title.slice(0, DOC_LIMITS.title),
    ownerId: viewer.id,
    html: input.blank === true ? "<p></p>" : contractTemplateHtml(),
    sheet: null,
    contract: {
      pairType: pair.pairType,
      status: "draft",
      terms: emptyTerms(timeline?.startDate ?? "", timeline?.endDate ?? ""),
      parties: [party(ordered[0]), party(ordered[1])],
      sentAt: null,
      signedAt: null,
      note: "",
      history: [{ at: now, actorId: viewer.id, actorName: viewer.username, text: "started the draft" }],
    },
    campaignId: String(campaign._id),
    campaignAccess: null,
    chatShares: [],
    rev: 1,
    createdAt: now,
    updatedAt: now,
    updatedBy: viewer.id,
  });
  const id = String(result.insertedId);
  const otherSignerId = otherSigner;
  void notifyDirect(viewer.id, otherSignerId, `📝 I started a contract draft “${title}” for ${campaignName}. You can edit it with me before we sign: ${appUrl(`/app/files/${id}`)}`);
  return { ok: true, value: id };
}

/* ------------------------------------------------------------------ */
/* Save content (autosave)                                             */
/* ------------------------------------------------------------------ */

export async function saveDocument(
  id: string,
  viewer: Viewer,
  input: { baseRev: unknown; title?: unknown; html?: unknown; sheet?: unknown; terms?: unknown },
): Promise<DocResult<{ rev: number; updatedAt: string; resetSignatures: boolean }> | { ok: false; error: string; status: 409; latest: DocumentView }> {
  const loaded = await load(id, viewer.id);
  if (!loaded.ok) return loaded;
  const { document, access, context } = loaded.value;
  if (access !== "edit") return fail("You can only view this file.", 403);
  if (typeof input.baseRev === "number" && input.baseRev !== document.rev) {
    return { ok: false, error: "Someone else saved a newer version.", status: 409, latest: await toView(loaded.value, viewer.id) };
  }

  const $set: Record<string, unknown> = {};
  if (input.title !== undefined) {
    const title = text(input.title, DOC_LIMITS.title).trim();
    if (!title) return fail("Give the file a name.");
    $set.title = title;
    document.title = title;
  }
  if (input.html !== undefined && document.kind !== "sheet") {
    if (typeof input.html !== "string") return fail("That content can't be saved.");
    if (input.html.length > DOC_LIMITS.html) return fail("This document is too long. Split it into two.");
    $set.html = roughSanitize(input.html);
    document.html = $set.html as string;
  }
  if (input.sheet !== undefined && document.kind === "sheet") {
    const sheet = cleanSheet(input.sheet);
    if (!sheet) return fail("That sheet can't be saved.");
    $set.sheet = sheet;
  }
  let resetSignatures = false;
  if (document.kind === "contract" && document.contract) {
    if (input.terms !== undefined) {
      document.contract.terms = cleanTerms(input.terms, document.contract.terms, context ? currencyOf(context.campaign.fields) : DEFAULT_CURRENCY);
      $set["contract.terms"] = document.contract.terms;
    }
    /* Any change after someone signed means both must sign the new version. */
    if (document.contract.parties.some((party) => party.signature) && Object.keys($set).length) {
      resetSignatures = true;
      $set["contract.parties.0.signature"] = null;
      $set["contract.parties.1.signature"] = null;
    }
  }
  if (!Object.keys($set).length) return { ok: true, value: { rev: document.rev, updatedAt: document.updatedAt.toISOString(), resetSignatures: false } };

  const now = new Date();
  const update: Record<string, unknown> = { $set: { ...$set, updatedAt: now, updatedBy: viewer.id }, $inc: { rev: 1 } };
  if (resetSignatures) {
    (update as { $push?: unknown }).$push = {
      "contract.history": { $each: [{ at: now, actorId: viewer.id, actorName: viewer.username, text: "changed the contract after it was signed — signatures were cleared" }], $slice: -200 },
    };
  }
  const result = await (await collection()).findOneAndUpdate({ _id: document._id, rev: document.rev }, update, { returnDocument: "after" });
  if (!result) {
    const fresh = await load(id, viewer.id);
    if (fresh.ok) return { ok: false, error: "Someone else saved a newer version.", status: 409, latest: await toView(fresh.value, viewer.id) };
    return fresh;
  }
  if (resetSignatures && document.contract) {
    for (const party of document.contract.parties) {
      if (party.signature && party.representativeId) {
        void notifyDirect(viewer.id, party.representativeId, `✏️ I changed “${document.title}” after you signed, so it needs your signature again: ${appUrl(`/app/files/${id}`)}`);
      }
    }
  }
  return { ok: true, value: { rev: result.rev, updatedAt: now.toISOString(), resetSignatures } };
}

/* ------------------------------------------------------------------ */
/* Sharing                                                             */
/* ------------------------------------------------------------------ */

/** Writes to the campaign dashboard's activity log (see lib/db/workspace.ts). */
async function logToCampaign(campaignId: string, actorId: string, line: string, area: "file" | "contract" = "file") {
  try {
    const db = await getDatabase();
    await db.collection("campaign_log").insertOne({ campaignId, area, actorId, text: line.slice(0, 400), tab: area === "file" ? "files" : "contracts", at: new Date() });
  } catch (error) {
    console.error("[documents] could not write the campaign log", error);
  }
}

export async function updateSharing(id: string, viewer: Viewer, input: { campaignId: unknown; campaignAccess: unknown }): Promise<DocResult<null>> {
  const document = await findDoc(id);
  if (!document) return fail("We couldn't find this file.", 404);
  if (document.kind === "contract") return fail("Contracts are always shared with both sides only.");
  if (document.ownerId !== viewer.id) return fail("Only the owner can change who sees this file.", 403);
  let campaignId: string | null = null;
  let campaignAccess: DocAccess | null = null;
  if (typeof input.campaignId === "string" && input.campaignId) {
    const campaign = await findCampaign(input.campaignId);
    if (!campaign || !isMember(campaign, viewer.id)) return fail("You can only post to campaigns you are part of.", 403);
    campaignId = String(campaign._id);
    campaignAccess = input.campaignAccess === "view" ? "view" : "edit";
  }
  await (await collection()).updateOne({ _id: document._id }, { $set: { campaignId, campaignAccess, updatedAt: new Date() }, $inc: { rev: 1 } });
  const noun = document.kind === "sheet" ? "sheet" : "doc";
  if (campaignId && campaignId !== document.campaignId) await logToCampaign(campaignId, viewer.id, `posted ${noun} “${document.title}” (${campaignAccess === "edit" ? "everyone can edit" : "view only"})`);
  else if (campaignId && campaignAccess !== document.campaignAccess) await logToCampaign(campaignId, viewer.id, `changed ${noun} “${document.title}” to ${campaignAccess === "edit" ? "everyone can edit" : "view only"}`);
  if (document.campaignId && document.campaignId !== campaignId) await logToCampaign(document.campaignId, viewer.id, `took ${noun} “${document.title}” off the dashboard`);
  return { ok: true, value: null };
}

export async function shareToChat(id: string, viewer: Viewer, input: { conversationId: unknown; access: unknown; note: unknown }): Promise<DocResult<null>> {
  const document = await findDoc(id);
  if (!document) return fail("We couldn't find this file.", 404);
  if (document.kind === "contract") return fail("Contracts stay between the two sides. Share the campaign dashboard instead.");
  if (document.ownerId !== viewer.id) return fail("Only the owner can share this file.", 403);
  if (typeof input.conversationId !== "string") return fail("Pick a chat.");
  const conversation = await findConversation(input.conversationId, viewer.id);
  if (!conversation) return fail("You are not in that chat.", 403);
  const access: DocAccess = input.access === "edit" ? "edit" : "view";
  const name = conversation.type === "group" ? conversation.name || "Group chat" : "Direct chat";
  const sent = await sendMessage(conversation, viewer.id, {
    share: { kind: "file", data: { title: document.title, file: { id, kind: document.kind, access } } },
  });
  if (!sent.ok) return fail(sent.error, sent.status);
  const note = text(input.note, 500).trim();
  if (note) await sendMessage(conversation, viewer.id, { text: note });
  const docs = await collection();
  await docs.updateOne({ _id: document._id }, { $pull: { chatShares: { conversationId: input.conversationId } } });
  await docs.updateOne(
    { _id: document._id },
    { $push: { chatShares: { conversationId: input.conversationId, name, access, sharedAt: new Date(), sharedBy: viewer.id } }, $inc: { rev: 1 } },
  );
  return { ok: true, value: null };
}

export async function removeChatShare(id: string, viewer: Viewer, conversationId: string): Promise<DocResult<null>> {
  const document = await findDoc(id);
  if (!document) return fail("We couldn't find this file.", 404);
  if (document.ownerId !== viewer.id) return fail("Only the owner can change who sees this file.", 403);
  await (await collection()).updateOne({ _id: document._id }, { $pull: { chatShares: { conversationId } }, $inc: { rev: 1 } });
  return { ok: true, value: null };
}

export async function deleteDocument(id: string, viewer: Viewer): Promise<DocResult<null>> {
  const document = await findDoc(id);
  if (!document) return fail("We couldn't find this file.", 404);
  if (document.ownerId !== viewer.id) return fail("Only the owner can delete this file.", 403);
  if (document.contract && (document.contract.status === "signed" || document.contract.parties.some((party) => party.signature))) {
    return fail("Signed contracts are kept as a record. You can't delete them.");
  }
  if (document.contract && document.contract.status === "sent") return fail("Withdraw the contract before deleting it.");
  await (await collection()).deleteOne({ _id: document._id });
  return { ok: true, value: null };
}

export async function duplicateDocument(id: string, viewer: Viewer): Promise<DocResult<string>> {
  const loaded = await load(id, viewer.id);
  if (!loaded.ok) return loaded;
  const { document } = loaded.value;
  if (document.kind === "contract") return fail("Use “Amend” on a signed contract to start a new version.");
  const now = new Date();
  const result = await (await collection()).insertOne({
    kind: document.kind,
    title: `${document.title} (copy)`.slice(0, DOC_LIMITS.title),
    ownerId: viewer.id,
    html: document.html,
    sheet: document.sheet,
    contract: null,
    campaignId: null,
    campaignAccess: null,
    chatShares: [],
    rev: 1,
    createdAt: now,
    updatedAt: now,
    updatedBy: viewer.id,
  });
  return { ok: true, value: String(result.insertedId) };
}

/* ------------------------------------------------------------------ */
/* Contract workflow                                                   */
/* ------------------------------------------------------------------ */

async function emailOf(userIds: string[]): Promise<Map<string, PublicUser>> {
  const users = await findUsersByIds([...new Set(userIds.filter(Boolean))]);
  return new Map(users.map((user) => [user.id, user]));
}

async function mailContract(toIds: string[], input: { headline: string; title: string; campaign: string; body: string; id: string }) {
  const users = await emailOf(toIds);
  for (const id of toIds) {
    const user = users.get(id);
    if (!user?.email) continue;
    const mail = contractEmail({ ...input, link: appUrl(`/app/files/${input.id}`) });
    void sendMail({ to: user.email, ...mail });
  }
}

async function logCampaign(campaignId: string, actor: Viewer, line: string) {
  if (!ObjectId.isValid(campaignId)) return;
  const db = await getDatabase();
  await db.collection("campaigns").updateOne(
    { _id: new ObjectId(campaignId) },
    { $push: { activity: { $each: [{ at: new Date(), actorId: actor.id, actorName: actor.username, text: line }], $slice: -200 } } } as never,
  );
}

export type ContractActionInput = {
  action?: unknown;
  name?: unknown;
  title?: unknown;
  agree?: unknown;
  note?: unknown;
  side?: unknown;
  signerId?: unknown;
  baseRev?: unknown;
};

export async function contractAction(id: string, viewer: Viewer, input: ContractActionInput): Promise<DocResult<{ id: string }>> {
  const loaded = await load(id, viewer.id);
  if (!loaded.ok) return loaded;
  const { document, context } = loaded.value;
  const contract = document.contract;
  if (!contract || !context) return fail("This file is not a contract.");
  const side = sideOf(context, viewer.id);
  const docs = await collection();
  const now = new Date();
  const campaignName = context.campaign.fields.overview.name || "your campaign";
  const reps = contract.parties.map((party) => party.representativeId ?? "").filter(Boolean);
  const log = (line: string) => ({ "contract.history": { $each: [{ at: now, actorId: viewer.id, actorName: viewer.username, text: line }], $slice: -200 } });
  const guardRev = typeof input.baseRev === "number" ? { rev: input.baseRev } : {};

  switch (input.action) {
    case "send": {
      if (contract.status !== "draft") return fail("This contract is not a draft.");
      if (side === null && document.ownerId !== viewer.id) return fail("Only the two sides can send it.", 403);
      const view = await buildContractView(document, context, viewer.id);
      if (view.missing.length) return fail(`Fill in first: ${view.missing.join(", ")}.`);
      const parties = contract.parties.map((party) => ({ ...party, signature: null, viewedAt: party.representativeId === viewer.id ? now : null, remindedAt: null, reminders: 0 }));
      const result = await docs.updateOne(
        { _id: document._id, ...guardRev },
        { $set: { "contract.status": "sent", "contract.sentAt": now, "contract.note": "", "contract.parties": parties, updatedAt: now, updatedBy: viewer.id }, $inc: { rev: 1 }, $push: log("sent it for signatures") },
      );
      if (!result.matchedCount) return fail("The contract changed a moment ago. Check it and try again.", 409);
      const others = reps.filter((rep) => rep !== viewer.id);
      for (const rep of others) void notifyDirect(viewer.id, rep, `✍️ “${document.title}” is ready for your signature (${campaignName}): ${appUrl(`/app/files/${id}`)}`);
      void mailContract(others, { headline: "A contract is waiting for your signature", title: document.title, campaign: campaignName, body: `${viewer.username} sent this contract for signatures. Read the terms and sign, or ask for changes.`, id });
      return { ok: true, value: { id } };
    }
    case "sign": {
      if (contract.status !== "sent") return fail("This contract is not open for signatures.");
      const index = contract.parties.findIndex((party) => party.representativeId === viewer.id && !party.signature);
      if (index < 0) return fail("Only the chosen signer can sign for their side.", 403);
      const name = text(input.name, 80).trim();
      if (name.length < 2) return fail("Type your full name to sign.");
      if (input.agree !== true) return fail("Tick the box to confirm you agree to the terms.");
      const signature: Signature = { name, title: text(input.title, 80).trim(), signedAt: now, hash: contentHash(document) };
      const other = contract.parties[index === 0 ? 1 : 0];
      const bothSigned = Boolean(other.signature && other.signature.hash === signature.hash);
      const $set: Record<string, unknown> = { [`contract.parties.${index}.signature`]: signature, [`contract.parties.${index}.viewedAt`]: contract.parties[index].viewedAt ?? now, updatedAt: now, updatedBy: viewer.id };
      if (bothSigned) {
        $set["contract.status"] = "signed";
        $set["contract.signedAt"] = now;
      }
      const result = await docs.updateOne(
        { _id: document._id, rev: document.rev, "contract.status": "sent" },
        { $set, $inc: { rev: 1 }, $push: log(bothSigned ? "signed — the contract is now in effect" : `signed for ${contract.parties[index].name}`) },
      );
      if (!result.matchedCount) return fail("The contract changed while you were reading. Check the latest version and sign again.", 409);
      const others = reps.filter((rep) => rep !== viewer.id);
      if (bothSigned) {
        for (const rep of others) void notifyDirect(viewer.id, rep, `✅ “${document.title}” is signed by both sides. It's on the campaign dashboard: ${appUrl(`/app/campaigns/${document.campaignId}/dashboard`)}`);
        void mailContract([...others, viewer.id], { headline: "Contract signed by both sides", title: document.title, campaign: campaignName, body: "Both signers have confirmed. The signed contract is saved on the campaign dashboard.", id });
        void logCampaign(document.campaignId ?? "", viewer, `signed the contract “${document.title}”`);
      } else {
        for (const rep of others) void notifyDirect(viewer.id, rep, `✍️ I signed “${document.title}”. It's waiting for your signature: ${appUrl(`/app/files/${id}`)}`);
      }
      return { ok: true, value: { id } };
    }
    case "request_changes": {
      if (contract.status !== "sent") return fail("Only contracts waiting for signatures can be sent back.");
      if (side === null) return fail("Only the two sides can ask for changes.", 403);
      const note = text(input.note, DOC_LIMITS.note).trim();
      if (note.length < 5) return fail("Say what should change (at least 5 characters).");
      await docs.updateOne(
        { _id: document._id },
        {
          $set: { "contract.status": "draft", "contract.note": note, "contract.parties.0.signature": null, "contract.parties.1.signature": null, updatedAt: now, updatedBy: viewer.id },
          $inc: { rev: 1 },
          $push: log(`asked for changes: ${note}`),
        },
      );
      for (const rep of reps.filter((item) => item !== viewer.id)) void notifyDirect(viewer.id, rep, `↩️ I asked for changes on “${document.title}”: ${note}\n${appUrl(`/app/files/${id}`)}`);
      return { ok: true, value: { id } };
    }
    case "withdraw": {
      if (contract.status !== "sent") return fail("This contract is not waiting for signatures.");
      if (side === null && document.ownerId !== viewer.id) return fail("Only the two sides can withdraw it.", 403);
      await docs.updateOne(
        { _id: document._id },
        { $set: { "contract.status": "draft", "contract.parties.0.signature": null, "contract.parties.1.signature": null, updatedAt: now, updatedBy: viewer.id }, $inc: { rev: 1 }, $push: log("moved it back to draft") },
      );
      return { ok: true, value: { id } };
    }
    case "cancel": {
      if (document.ownerId !== viewer.id) return fail("Only the person who started this contract can cancel it.", 403);
      if (contract.status === "signed" || contract.status === "void") return fail("Signed contracts can't be cancelled here. Start an amendment instead.");
      const note = text(input.note, DOC_LIMITS.note).trim();
      await docs.updateOne(
        { _id: document._id },
        { $set: { "contract.status": "void", "contract.note": note, updatedAt: now, updatedBy: viewer.id }, $inc: { rev: 1 }, $push: log(note ? `cancelled it: ${note}` : "cancelled it") },
      );
      for (const rep of reps.filter((item) => item !== viewer.id)) void notifyDirect(viewer.id, rep, `🚫 I cancelled the contract draft “${document.title}”.${note ? ` ${note}` : ""}`);
      return { ok: true, value: { id } };
    }
    case "set_signer": {
      if (input.side !== 0 && input.side !== 1) return fail("Pick a side.");
      const index: 0 | 1 = input.side;
      const party = contract.parties[index];
      if (party.kind === "kol") return fail("KOL / KOC always sign for themselves.");
      if (contract.status === "signed" || contract.status === "void") return fail("This contract is closed.");
      if (party.signature) return fail("This side already signed. Ask for changes first.");
      if (side !== index && document.ownerId !== viewer.id) return fail("Only people on that side can pick its signer.", 403);
      const signerId = typeof input.signerId === "string" ? input.signerId : "";
      if (!context.people[index].includes(signerId)) return fail("The signer must be on that side and in this campaign.");
      const title = text(input.title, 80).trim();
      await docs.updateOne(
        { _id: document._id },
        {
          $set: { [`contract.parties.${index}.representativeId`]: signerId, [`contract.parties.${index}.representativeTitle`]: title, [`contract.parties.${index}.viewedAt`]: null, [`contract.parties.${index}.reminders`]: 0, [`contract.parties.${index}.remindedAt`]: null, updatedAt: now, updatedBy: viewer.id },
          $inc: { rev: 1 },
          $push: log(`chose the signer for ${party.name}`),
        },
      );
      if (signerId !== viewer.id) {
        void notifyDirect(viewer.id, signerId, `🖊️ You were chosen to sign “${document.title}” for ${party.name}: ${appUrl(`/app/files/${id}`)}`);
        if (contract.status === "sent") void mailContract([signerId], { headline: "You were chosen to sign a contract", title: document.title, campaign: campaignName, body: `${viewer.username} chose you to sign for ${party.name}.`, id });
      }
      return { ok: true, value: { id } };
    }
    case "amend": {
      if (contract.status !== "signed") return fail("Only signed contracts can be amended.");
      if (side === null) return fail("Only the two sides can amend it.", 403);
      const result = await docs.insertOne({
        kind: "contract",
        title: `${document.title.replace(/ — amendment( \d+)?$/i, "")} — amendment`.slice(0, DOC_LIMITS.title),
        ownerId: viewer.id,
        html: document.html,
        sheet: null,
        contract: {
          ...contract,
          status: "draft",
          parties: contract.parties.map((party) => ({ ...party, signature: null, viewedAt: null, remindedAt: null, reminders: 0 })) as [PartyDoc, PartyDoc],
          sentAt: null,
          signedAt: null,
          note: "",
          history: [{ at: now, actorId: viewer.id, actorName: viewer.username, text: `started an amendment of “${document.title}”` }],
        },
        campaignId: document.campaignId,
        campaignAccess: null,
        chatShares: [],
        rev: 1,
        createdAt: now,
        updatedAt: now,
        updatedBy: viewer.id,
      });
      return { ok: true, value: { id: String(result.insertedId) } };
    }
    default:
      return fail("Unknown action.");
  }
}

/* ------------------------------------------------------------------ */
/* Reminders                                                           */
/* ------------------------------------------------------------------ */

/** Emails and chat nudges for signers who haven't opened or signed yet. */
export async function dispatchContractReminders(): Promise<number> {
  const docs = await collection();
  const now = Date.now();
  const waiting = await docs.find({ kind: "contract", "contract.status": "sent" }).limit(200).toArray();
  let sent = 0;
  for (const document of waiting) {
    const contract = document.contract!;
    if (!contract.sentAt) continue;
    for (let index = 0; index < 2; index++) {
      const party = contract.parties[index];
      if (party.signature || !party.representativeId || party.reminders >= MAX_REMINDERS) continue;
      const since = Math.max(contract.sentAt.getTime(), party.remindedAt?.getTime() ?? 0);
      if (now - since < REMIND_EVERY) continue;
      const claimed = await docs.updateOne(
        { _id: document._id, [`contract.parties.${index}.reminders`]: party.reminders, "contract.status": "sent" },
        { $set: { [`contract.parties.${index}.remindedAt`]: new Date() }, $inc: { [`contract.parties.${index}.reminders`]: 1 } },
      );
      if (!claimed.modifiedCount) continue;
      const id = String(document._id);
      const unseen = !party.viewedAt;
      const other = contract.parties[index === 0 ? 1 : 0];
      const from = other.representativeId ?? document.ownerId;
      const names = await campaignNames(document.campaignId ? [document.campaignId] : []);
      void notifyDirect(from, party.representativeId, `⏰ Reminder: “${document.title}” ${unseen ? "hasn't been opened yet" : "is still waiting for your signature"}. ${appUrl(`/app/files/${id}`)}`);
      void mailContract([party.representativeId], {
        headline: unseen ? "You haven't opened this contract yet" : "This contract still needs your signature",
        title: document.title,
        campaign: names.get(document.campaignId ?? "") ?? "Campaign",
        body: `${other.name} is waiting for ${party.name} to ${unseen ? "read and sign" : "sign"} this contract.`,
        id,
      });
      sent += 1;
    }
  }
  return sent;
}

/* ------------------------------------------------------------------ */
/* Campaign dashboard                                                  */
/* ------------------------------------------------------------------ */

export async function campaignDashboard(campaign: CampaignDocument, viewerId: string) {
  const id = String(campaign._id);
  const team = campaign.members.find((member) => member.userId === viewerId)?.origin === "brand";
  const [pro, files, people, pairs, agency, owed] = await Promise.all([
    campaignIsPro(campaign),
    listDocuments(viewerId, { campaignId: id }),
    peopleMap(campaign.members.map((member) => member.userId)),
    sidesIn(campaign, viewerId),
    campaign.lockedAgencyId ? findCompanyById(campaign.lockedAgencyId) : Promise.resolve(null),
    team ? import("@/lib/db/creator-fees").then(({ owedCreators }) => owedCreators(id)) : 0,
  ]);
  const contracts = files.filter((file) => file.kind === "contract");
  const documents = files.filter((file) => file.kind !== "contract");
  const me = campaign.members.find((member) => member.userId === viewerId)!;
  /* `pro` opens the Awareness tab and the report. */
  return {
    campaign: {
      id,
      name: campaign.fields.overview.name || "Untitled campaign",
      status: campaign.status,
      brand: { id: campaign.brandId, ...campaign.brandSnapshot },
      agency: companyRef(agency),
      startDate: campaign.fields.timeline?.startDate ?? "",
      endDate: campaign.fields.timeline?.endDate ?? "",
      currency: currencyOf(campaign.fields),
      timezone: zoneOf(campaign.fields),
      pro,
    },
    me: { id: viewerId, role: me.role, origin: me.origin, canContract: pairs.length > 0, lead: me.role === "lead" },
    members: campaign.members
      .map((member) => ({ person: people.get(member.userId), role: member.role, origin: member.origin }))
      .filter((item): item is { person: PersonRef; role: typeof me.role; origin: typeof me.origin } => Boolean(item.person)),
    contracts,
    documents,
    stats: {
      signed: contracts.filter((item) => item.contractStatus === "signed").length,
      waiting: contracts.filter((item) => item.contractStatus === "sent").length,
      drafts: contracts.filter((item) => item.contractStatus === "draft").length,
      mine: contracts.filter((item) => item.needsMySignature).length,
      /** Creators the brand still has to pay Collabo for. */
      owed,
    },
  };
}
