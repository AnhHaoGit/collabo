import { ObjectId, type Collection, type Filter } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { releaseRemoved } from "@/lib/cloud-media";
import { presenceOf, publish } from "@/lib/chat-events";
import {
  CHAT_LIMITS,
  attachmentKind,
  previewText,
  type Attachment,
  type ChatMessage,
  type ChatPerson,
  type ConversationDetail,
  type ConversationMember,
  type ConversationSummary,
  type GroupRole,
  type MessageType,
  type Poll,
  type SharedItem,
  type ShareKind,
} from "@/lib/chat-types";
import type { UserRole } from "@/lib/validation";

/* ------------------------------------------------------------------ */
/* Documents                                                           */
/* ------------------------------------------------------------------ */

type MemberDocument = {
  userId: string;
  role: GroupRole;
  joinedAt: Date;
  lastReadAt: Date | null;
  mutedUntil: Date | null;
  pinnedAt: Date | null;
};

export type ConversationDocument = {
  _id?: ObjectId;
  type: "direct" | "group";
  /** Sorted ids joined by ":", direct chats only. Keeps one chat per pair. */
  directKey?: string;
  memberIds: string[];
  members: MemberDocument[];
  name: string;
  avatarUrl: string;
  createdBy: string;
  pinned: { messageId: string; pinnedBy: string; pinnedAt: Date }[];
  lastMessage: { id: string; text: string; senderId: string; type: MessageType; at: Date } | null;
  createdAt: Date;
  updatedAt: Date;
};

export type MessageDocument = {
  _id?: ObjectId;
  conversationId: string;
  senderId: string;
  type: MessageType;
  text: string;
  attachments: Attachment[];
  mentions: string[];
  replyToId: string | null;
  reactions: { emoji: string; userIds: string[] }[];
  poll: Poll | null;
  share: SharedItem | null;
  editedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
};

const CONVERSATIONS = "conversations";
const MESSAGES = "messages";

let indexes: Promise<void> | undefined;

async function ensureIndexes() {
  if (!indexes) {
    indexes = (async () => {
      const db = await getDatabase();
      await Promise.all([
        db.collection(CONVERSATIONS).createIndex({ memberIds: 1, updatedAt: -1 }),
        db.collection(CONVERSATIONS).createIndex(
          { directKey: 1 },
          { unique: true, partialFilterExpression: { directKey: { $type: "string" } } },
        ),
        db.collection(MESSAGES).createIndex({ conversationId: 1, createdAt: -1 }),
        db.collection(MESSAGES).createIndex({ conversationId: 1, mentions: 1, createdAt: -1 }),
      ]);
    })().catch((error) => {
      indexes = undefined;
      throw error;
    });
  }
  await indexes;
}

async function conversations(): Promise<Collection<ConversationDocument>> {
  await ensureIndexes();
  return (await getDatabase()).collection<ConversationDocument>(CONVERSATIONS);
}

async function messages(): Promise<Collection<MessageDocument>> {
  await ensureIndexes();
  return (await getDatabase()).collection<MessageDocument>(MESSAGES);
}

function oid(id: string): ObjectId | null {
  return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

export type ChatResult<T> = { ok: true; value: T } | { ok: false; error: string; status: number };

const fail = (error: string, status = 400) => ({ ok: false as const, error, status });

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

type UserLite = { _id: ObjectId; username: string; avatarUrl?: string; role?: UserRole; headline?: string; status?: string };

const ONLINE_MS = 70_000;

export async function loadPeople(ids: string[]): Promise<Map<string, ChatPerson>> {
  const unique = [...new Set(ids)].filter(ObjectId.isValid);
  if (!unique.length) return new Map();
  const db = await getDatabase();
  const [docs, seen] = await Promise.all([
    db
      .collection("users")
      .find({ _id: { $in: unique.map((id) => new ObjectId(id)) } })
      .project<UserLite>({ username: 1, avatarUrl: 1, role: 1, headline: 1 })
      .toArray(),
    presenceOf(unique),
  ]);
  const now = Date.now();
  return new Map(
    docs.map((doc) => {
      const id = String(doc._id);
      const at = seen.get(id) ?? null;
      return [
        id,
        {
          id,
          username: doc.username,
          avatarUrl: doc.avatarUrl ?? "",
          role: doc.role,
          headline: doc.headline ?? "",
          online: Boolean(at && now - at.getTime() < ONLINE_MS),
          lastSeenAt: at ? at.toISOString() : null,
        },
      ];
    }),
  );
}

function fallbackPerson(id: string): ChatPerson {
  return { id, username: "Former member", avatarUrl: "", headline: "", online: false, lastSeenAt: null };
}

/** People you can start a chat with or add to a group. Only people, never company pages. */
export async function searchPeople(viewerId: string, query: string, limit = 20): Promise<ChatPerson[]> {
  const db = await getDatabase();
  const filter: Record<string, unknown> = { role: { $exists: true }, status: { $ne: "inactive" } };
  const viewer = oid(viewerId);
  if (viewer) filter._id = { $ne: viewer };
  const needle = query.trim().slice(0, 60);
  if (needle) {
    const safe = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [{ username: { $regex: safe, $options: "i" } }, { headline: { $regex: safe, $options: "i" } }];
  }
  const docs = await db
    .collection("users")
    .find(filter)
    .project<UserLite>({ _id: 1 })
    .sort({ lastLoginAt: -1 })
    .limit(limit)
    .toArray();
  const people = await loadPeople(docs.map((doc) => String(doc._id)));
  return docs.map((doc) => people.get(String(doc._id))).filter(Boolean) as ChatPerson[];
}

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

function memberOf(conversation: ConversationDocument, userId: string): MemberDocument | undefined {
  return conversation.members.find((member) => member.userId === userId);
}

async function countUnread(conversation: ConversationDocument, userId: string): Promise<{ unread: number; mentioned: boolean }> {
  const member = memberOf(conversation, userId);
  if (!member || !conversation.lastMessage) return { unread: 0, mentioned: false };
  if (member.lastReadAt && member.lastReadAt >= conversation.lastMessage.at) return { unread: 0, mentioned: false };
  const filter: Filter<MessageDocument> = {
    conversationId: String(conversation._id),
    senderId: { $ne: userId },
    type: { $ne: "system" },
    deletedAt: null,
    ...(member.lastReadAt ? { createdAt: { $gt: member.lastReadAt } } : {}),
  };
  const collection = await messages();
  const [unread, mention] = await Promise.all([
    collection.countDocuments(filter, { limit: 99 }),
    collection.countDocuments({ ...filter, mentions: userId }, { limit: 1 }),
  ]);
  return { unread, mentioned: mention > 0 };
}

function summaryOf(
  conversation: ConversationDocument,
  viewerId: string,
  people: Map<string, ChatPerson>,
  counts: { unread: number; mentioned: boolean },
): ConversationSummary {
  const member = memberOf(conversation, viewerId);
  const others = conversation.memberIds.filter((id) => id !== viewerId);
  const peer = conversation.type === "direct" ? people.get(others[0]) ?? fallbackPerson(others[0] ?? "") : null;
  const last = conversation.lastMessage;
  const name =
    conversation.type === "direct"
      ? peer?.username ?? "Chat"
      : conversation.name ||
        others
          .slice(0, 3)
          .map((id) => people.get(id)?.username ?? "member")
          .join(", ");
  return {
    id: String(conversation._id),
    type: conversation.type,
    name,
    avatarUrl: conversation.type === "direct" ? peer?.avatarUrl ?? "" : conversation.avatarUrl,
    peer,
    memberCount: conversation.memberIds.length,
    memberPreview: others.slice(0, 3).map((id) => people.get(id) ?? fallbackPerson(id)),
    lastMessage: last
      ? {
          text: last.text,
          senderId: last.senderId,
          senderName: last.senderId === viewerId ? "You" : people.get(last.senderId)?.username ?? "",
          at: last.at.toISOString(),
          type: last.type,
        }
      : null,
    unread: counts.unread,
    mentioned: counts.mentioned,
    mutedUntil: member?.mutedUntil && member.mutedUntil > new Date() ? member.mutedUntil.toISOString() : null,
    pinnedAt: member?.pinnedAt ? member.pinnedAt.toISOString() : null,
    updatedAt: conversation.updatedAt.toISOString(),
  };
}

export async function listConversations(viewerId: string): Promise<ConversationSummary[]> {
  const all = await (await conversations()).find({ memberIds: viewerId }).sort({ updatedAt: -1 }).limit(200).toArray();
  /* A direct chat nobody has written in yet only shows for the person who opened it. */
  const docs = all.filter((doc) => doc.type !== "direct" || doc.lastMessage || doc.createdBy === viewerId);
  const peopleIds = docs.flatMap((doc) => [...doc.memberIds.slice(0, 4), doc.lastMessage?.senderId ?? ""]);
  const [people, counts] = await Promise.all([loadPeople(peopleIds), Promise.all(docs.map((doc) => countUnread(doc, viewerId)))]);
  return docs
    .map((doc, index) => summaryOf(doc, viewerId, people, counts[index]))
    .sort((a, b) => {
      if (Boolean(a.pinnedAt) !== Boolean(b.pinnedAt)) return a.pinnedAt ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

/** Unread messages across chats that are not muted. For the nav badge. */
export async function unreadTotal(viewerId: string): Promise<number> {
  const docs = await (await conversations()).find({ memberIds: viewerId }).sort({ updatedAt: -1 }).limit(200).toArray();
  const now = new Date();
  const counts = await Promise.all(
    docs.map((doc) => {
      const member = memberOf(doc, viewerId);
      if (member?.mutedUntil && member.mutedUntil > now) return Promise.resolve({ unread: 0, mentioned: false });
      return countUnread(doc, viewerId);
    }),
  );
  return counts.reduce((sum, item) => sum + item.unread, 0);
}

export async function findConversation(id: string, viewerId: string): Promise<ConversationDocument | null> {
  const _id = oid(id);
  if (!_id) return null;
  return (await conversations()).findOne({ _id, memberIds: viewerId });
}

export async function conversationDetail(conversation: ConversationDocument, viewerId: string): Promise<ConversationDetail> {
  const [people, counts] = await Promise.all([
    loadPeople([...conversation.memberIds, conversation.lastMessage?.senderId ?? ""]),
    countUnread(conversation, viewerId),
  ]);
  const summary = summaryOf(conversation, viewerId, people, counts);
  const members: ConversationMember[] = conversation.members
    .map((member) => ({
      ...(people.get(member.userId) ?? fallbackPerson(member.userId)),
      groupRole: member.role,
      joinedAt: member.joinedAt.toISOString(),
      lastReadAt: member.lastReadAt ? member.lastReadAt.toISOString() : null,
    }))
    .sort((a, b) => ["owner", "admin", "member"].indexOf(a.groupRole) - ["owner", "admin", "member"].indexOf(b.groupRole));
  return {
    ...summary,
    members,
    pinned: conversation.pinned.map((pin) => ({ ...pin, pinnedAt: pin.pinnedAt.toISOString() })),
    createdBy: conversation.createdBy,
    myRole: memberOf(conversation, viewerId)?.role ?? "member",
  };
}

async function messageViews(docs: MessageDocument[]): Promise<ChatMessage[]> {
  const replyIds = [...new Set(docs.map((doc) => doc.replyToId).filter(Boolean) as string[])].filter(ObjectId.isValid);
  const replies = replyIds.length
    ? await (await messages()).find({ _id: { $in: replyIds.map((id) => new ObjectId(id)) } }).toArray()
    : [];
  const replyMap = new Map(replies.map((doc) => [String(doc._id), doc]));
  return docs.map((doc) => {
    const reply = doc.replyToId ? replyMap.get(doc.replyToId) : undefined;
    const deleted = Boolean(doc.deletedAt);
    return {
      id: String(doc._id),
      conversationId: doc.conversationId,
      senderId: doc.senderId,
      type: doc.type,
      text: deleted ? "" : doc.text,
      attachments: deleted ? [] : doc.attachments,
      mentions: doc.mentions,
      replyTo: reply
        ? {
            id: String(reply._id),
            senderId: reply.senderId,
            text: reply.deletedAt ? "" : previewText({ ...reply, deletedAt: null }),
            type: reply.type,
            deleted: Boolean(reply.deletedAt),
          }
        : null,
      reactions: deleted ? [] : doc.reactions.filter((reaction) => reaction.userIds.length),
      poll: deleted ? null : doc.poll,
      share: deleted ? null : doc.share,
      editedAt: doc.editedAt ? doc.editedAt.toISOString() : null,
      deletedAt: doc.deletedAt ? doc.deletedAt.toISOString() : null,
      createdAt: doc.createdAt.toISOString(),
    };
  });
}

async function messageView(doc: MessageDocument): Promise<ChatMessage> {
  return (await messageViews([doc]))[0];
}

/* ------------------------------------------------------------------ */
/* Conversations                                                       */
/* ------------------------------------------------------------------ */

function newMember(userId: string, role: GroupRole, now: Date): MemberDocument {
  return { userId, role, joinedAt: now, lastReadAt: now, mutedUntil: null, pinnedAt: null };
}

async function usersExist(ids: string[]): Promise<string[]> {
  const valid = ids.filter(ObjectId.isValid);
  if (!valid.length) return [];
  const db = await getDatabase();
  const docs = await db
    .collection("users")
    .find({ _id: { $in: valid.map((id) => new ObjectId(id)) }, role: { $exists: true } })
    .project<{ _id: ObjectId }>({ _id: 1 })
    .toArray();
  return docs.map((doc) => String(doc._id));
}

/** The one direct chat between two people, created on first use. */
export async function openDirect(viewerId: string, targetId: string): Promise<ChatResult<string>> {
  if (viewerId === targetId) return fail("You can't message yourself.", 422);
  const [exists] = await usersExist([targetId]);
  if (!exists) return fail("We couldn't find this person.", 404);
  const directKey = [viewerId, targetId].sort().join(":");
  const collection = await conversations();
  const found = await collection.findOne({ directKey });
  if (found) return { ok: true, value: String(found._id) };
  const now = new Date();
  try {
    const result = await collection.insertOne({
      type: "direct",
      directKey,
      memberIds: [viewerId, targetId],
      members: [newMember(viewerId, "member", now), { ...newMember(targetId, "member", now), lastReadAt: null }],
      name: "",
      avatarUrl: "",
      createdBy: viewerId,
      pinned: [],
      lastMessage: null,
      createdAt: now,
      updatedAt: now,
    });
    return { ok: true, value: String(result.insertedId) };
  } catch {
    /* Two tabs raced: the other insert won. */
    const again = await collection.findOne({ directKey });
    return again ? { ok: true, value: String(again._id) } : fail("Could not open the chat.", 500);
  }
}

async function systemMessage(conversation: ConversationDocument, actorId: string, text: string) {
  await insertMessage(conversation, actorId, {
    type: "system",
    text,
    attachments: [],
    mentions: [],
    replyToId: null,
    poll: null,
    share: null,
  });
}

export async function createGroup(viewerId: string, name: string, memberIds: string[]): Promise<ChatResult<string>> {
  const wanted = [...new Set(memberIds.filter((id) => id !== viewerId))];
  if (wanted.length < 2) return fail("Pick at least two people for a group.", 422);
  if (wanted.length + 1 > CHAT_LIMITS.groupMembers) return fail(`A group can have ${CHAT_LIMITS.groupMembers} people at most.`, 422);
  const existing = await usersExist(wanted);
  if (!existing.length) return fail("We couldn't find those people.", 404);
  const now = new Date();
  const doc: ConversationDocument = {
    type: "group",
    memberIds: [viewerId, ...existing],
    members: [newMember(viewerId, "owner", now), ...existing.map((id) => ({ ...newMember(id, "member", now), lastReadAt: null }))],
    name: name.trim().slice(0, CHAT_LIMITS.groupName),
    avatarUrl: "",
    createdBy: viewerId,
    pinned: [],
    lastMessage: null,
    createdAt: now,
    updatedAt: now,
  };
  const result = await (await conversations()).insertOne(doc);
  const conversation = { ...doc, _id: result.insertedId };
  await systemMessage(conversation, viewerId, "created the group");
  return { ok: true, value: String(result.insertedId) };
}

const canManage = (conversation: ConversationDocument, userId: string) =>
  ["owner", "admin"].includes(memberOf(conversation, userId)?.role ?? "");

async function touchConversation(conversation: ConversationDocument, extraUserIds: string[] = []) {
  await publish([...conversation.memberIds, ...extraUserIds], { kind: "conversation.update", conversationId: String(conversation._id) });
}

export async function updateGroup(
  conversation: ConversationDocument,
  viewerId: string,
  input: { name?: unknown; avatarUrl?: unknown },
): Promise<ChatResult<null>> {
  if (conversation.type !== "group") return fail("Only groups can be renamed.", 422);
  const $set: Partial<ConversationDocument> = { updatedAt: new Date() };
  const notes: string[] = [];
  if (typeof input.name === "string") {
    const name = input.name.trim().slice(0, CHAT_LIMITS.groupName);
    if (name !== conversation.name) {
      $set.name = name;
      notes.push(name ? `renamed the group to "${name}"` : "removed the group name");
    }
  }
  if (typeof input.avatarUrl === "string") {
    const url = input.avatarUrl.trim().slice(0, 400);
    if (url && !/^https:\/\//.test(url)) return fail("Use an uploaded image.", 422);
    $set.avatarUrl = url;
    notes.push(url ? "changed the group photo" : "removed the group photo");
  }
  if (!notes.length) return { ok: true, value: null };
  await (await conversations()).updateOne({ _id: conversation._id }, { $set });
  if (typeof $set.avatarUrl === "string") releaseRemoved(conversation.avatarUrl, $set.avatarUrl);
  const fresh = { ...conversation, ...$set };
  for (const note of notes) await systemMessage(fresh, viewerId, note);
  await touchConversation(fresh);
  return { ok: true, value: null };
}

/** Member-only settings: mute and pin in the list. */
export async function updateMyPrefs(
  conversation: ConversationDocument,
  viewerId: string,
  input: { muteMinutes?: unknown; pinned?: unknown },
): Promise<ChatResult<null>> {
  const $set: Record<string, unknown> = {};
  if (input.muteMinutes === null || input.muteMinutes === 0) $set["members.$.mutedUntil"] = null;
  else if (typeof input.muteMinutes === "number" && input.muteMinutes > 0) {
    const minutes = Math.min(input.muteMinutes, 60 * 24 * 365 * 10);
    $set["members.$.mutedUntil"] = new Date(Date.now() + minutes * 60_000);
  }
  if (typeof input.pinned === "boolean") $set["members.$.pinnedAt"] = input.pinned ? new Date() : null;
  if (!Object.keys($set).length) return { ok: true, value: null };
  await (await conversations()).updateOne({ _id: conversation._id, "members.userId": viewerId }, { $set });
  await publish([viewerId], { kind: "conversation.update", conversationId: String(conversation._id) });
  return { ok: true, value: null };
}

export async function addMembers(conversation: ConversationDocument, viewerId: string, userIds: string[]): Promise<ChatResult<number>> {
  if (conversation.type !== "group") return fail("Start a group to add more people.", 422);
  const wanted = [...new Set(userIds)].filter((id) => !conversation.memberIds.includes(id));
  if (!wanted.length) return fail("They are already in the group.", 422);
  if (conversation.memberIds.length + wanted.length > CHAT_LIMITS.groupMembers) {
    return fail(`A group can have ${CHAT_LIMITS.groupMembers} people at most.`, 422);
  }
  const existing = await usersExist(wanted);
  if (!existing.length) return fail("We couldn't find those people.", 404);
  const now = new Date();
  await (await conversations()).updateOne(
    { _id: conversation._id },
    {
      $push: { members: { $each: existing.map((id) => ({ ...newMember(id, "member", now), lastReadAt: null })) } },
      $addToSet: { memberIds: { $each: existing } },
      $set: { updatedAt: now },
    },
  );
  const people = await loadPeople(existing);
  const fresh = { ...conversation, memberIds: [...conversation.memberIds, ...existing] };
  await systemMessage(fresh, viewerId, `added ${existing.map((id) => people.get(id)?.username ?? "someone").join(", ")}`);
  await touchConversation(fresh);
  return { ok: true, value: existing.length };
}

export async function removeMember(conversation: ConversationDocument, viewerId: string, userId: string): Promise<ChatResult<null>> {
  if (conversation.type !== "group") return fail("You can't remove people from a direct chat.", 422);
  const leaving = userId === viewerId;
  const target = memberOf(conversation, userId);
  if (!target) return fail("They are not in this group.", 404);
  if (!leaving) {
    if (!canManage(conversation, viewerId)) return fail("Only group admins can remove people.", 403);
    if (target.role === "owner") return fail("The group owner can't be removed.", 409);
  }

  const remaining = conversation.members.filter((member) => member.userId !== userId);
  const collection = await conversations();

  if (!remaining.length) {
    await collection.deleteOne({ _id: conversation._id });
    await (await messages()).deleteMany({ conversationId: String(conversation._id) });
    await publish([userId], { kind: "conversation.removed", conversationId: String(conversation._id) });
    return { ok: true, value: null };
  }

  /* The owner leaves: the first admin, or the longest member, takes over. */
  if (target.role === "owner") {
    const heir = remaining.find((member) => member.role === "admin") ?? remaining[0];
    heir.role = "owner";
  }

  await collection.updateOne(
    { _id: conversation._id },
    { $set: { members: remaining, memberIds: remaining.map((member) => member.userId), updatedAt: new Date() } },
  );
  const people = await loadPeople([userId]);
  const fresh = { ...conversation, members: remaining, memberIds: remaining.map((member) => member.userId) };
  await systemMessage(fresh, viewerId, leaving ? "left the group" : `removed ${people.get(userId)?.username ?? "a member"}`);
  await touchConversation(fresh);
  await publish([userId], { kind: "conversation.removed", conversationId: String(conversation._id) });
  return { ok: true, value: null };
}

export async function setMemberRole(
  conversation: ConversationDocument,
  viewerId: string,
  userId: string,
  role: unknown,
): Promise<ChatResult<null>> {
  if (conversation.type !== "group") return fail("Roles only exist in groups.", 422);
  if (role !== "admin" && role !== "member") return fail("Pick admin or member.", 422);
  if (memberOf(conversation, viewerId)?.role !== "owner") return fail("Only the group owner can change roles.", 403);
  const target = memberOf(conversation, userId);
  if (!target) return fail("They are not in this group.", 404);
  if (target.role === "owner") return fail("The owner keeps their role.", 409);
  await (await conversations()).updateOne(
    { _id: conversation._id, "members.userId": userId },
    { $set: { "members.$.role": role } },
  );
  const people = await loadPeople([userId]);
  await systemMessage(conversation, viewerId, `${role === "admin" ? "made" : "removed"} ${people.get(userId)?.username ?? "a member"} ${role === "admin" ? "an admin" : "as admin"}`);
  await touchConversation(conversation);
  return { ok: true, value: null };
}

export async function markRead(conversation: ConversationDocument, viewerId: string): Promise<void> {
  const now = new Date();
  await (await conversations()).updateOne(
    { _id: conversation._id, "members.userId": viewerId },
    { $set: { "members.$.lastReadAt": now } },
  );
  await publish(conversation.memberIds, { kind: "read", conversationId: String(conversation._id), userId: viewerId, at: now.toISOString() });
}

export async function signalTyping(conversation: ConversationDocument, viewerId: string, username: string): Promise<void> {
  await publish(
    conversation.memberIds.filter((id) => id !== viewerId),
    { kind: "typing", conversationId: String(conversation._id), userId: viewerId, username },
  );
}

/* ------------------------------------------------------------------ */
/* Messages                                                            */
/* ------------------------------------------------------------------ */

export async function listMessages(
  conversation: ConversationDocument,
  options: { before?: string | null; around?: string | null; query?: string | null; media?: boolean },
): Promise<{ items: ChatMessage[]; hasMore: boolean }> {
  const collection = await messages();
  const conversationId = String(conversation._id);
  const filter: Filter<MessageDocument> = { conversationId };

  if (options.media) {
    const docs = await collection
      .find({ conversationId, deletedAt: null, "attachments.0": { $exists: true } })
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray();
    return { items: await messageViews(docs), hasMore: false };
  }

  if (options.query) {
    const safe = options.query.trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const docs = await collection
      .find({ conversationId, deletedAt: null, type: { $ne: "system" }, text: { $regex: safe, $options: "i" } })
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray();
    return { items: await messageViews(docs), hasMore: false };
  }

  /* Jump to a message (pinned, reply, search): load a page around it. */
  if (options.around && ObjectId.isValid(options.around)) {
    const target = await collection.findOne({ _id: new ObjectId(options.around), conversationId });
    if (target) {
      const [older, newer] = await Promise.all([
        collection.find({ conversationId, createdAt: { $lte: target.createdAt } }).sort({ createdAt: -1 }).limit(25).toArray(),
        collection.find({ conversationId, createdAt: { $gt: target.createdAt } }).sort({ createdAt: 1 }).limit(200).toArray(),
      ]);
      const docs = [...older.reverse(), ...newer];
      return { items: await messageViews(docs), hasMore: older.length === 25 };
    }
  }

  if (options.before && ObjectId.isValid(options.before)) {
    const pivot = await collection.findOne({ _id: new ObjectId(options.before), conversationId });
    if (pivot) filter.createdAt = { $lt: pivot.createdAt };
  }

  const docs = await collection.find(filter).sort({ createdAt: -1 }).limit(CHAT_LIMITS.pageSize + 1).toArray();
  const hasMore = docs.length > CHAT_LIMITS.pageSize;
  return { items: await messageViews(docs.slice(0, CHAT_LIMITS.pageSize).reverse()), hasMore };
}

type NewMessage = Pick<MessageDocument, "type" | "text" | "attachments" | "mentions" | "replyToId" | "poll" | "share">;

async function insertMessage(conversation: ConversationDocument, senderId: string, input: NewMessage, notice = false): Promise<ChatMessage> {
  const now = new Date();
  const doc: MessageDocument = {
    conversationId: String(conversation._id),
    senderId,
    ...input,
    reactions: [],
    editedAt: null,
    deletedAt: null,
    createdAt: now,
  };
  const result = await (await messages()).insertOne(doc);
  const saved = { ...doc, _id: result.insertedId };
  /* Writing means you read the chat. A notice Collabo sends for you does not. */
  const read = input.type !== "system" && !notice;
  const view = await messageView(saved);

  await (await conversations()).updateOne(
    { _id: conversation._id },
    {
      $set: {
        updatedAt: now,
        lastMessage: { id: view.id, text: previewText(view).slice(0, 160), senderId, type: input.type, at: now },
        ...(read ? { "members.$[me].lastReadAt": now } : {}),
      },
    },
    read ? { arrayFilters: [{ "me.userId": senderId }] } : {},
  );

  const people = await loadPeople([senderId, ...conversation.memberIds.slice(0, 3)]);
  const mutedFor = conversation.members.filter((member) => member.mutedUntil && member.mutedUntil > now).map((member) => member.userId);
  const groupName =
    conversation.type === "group"
      ? conversation.name || conversation.memberIds.slice(0, 3).map((id) => people.get(id)?.username ?? "").filter(Boolean).join(", ")
      : "";

  await publish(conversation.memberIds, {
    kind: "message.new",
    conversationId: String(conversation._id),
    message: view,
    mutedFor,
    senderName: people.get(senderId)?.username ?? "Someone",
    conversationName: groupName,
  });
  return view;
}

function cleanAttachments(value: unknown): Attachment[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, CHAT_LIMITS.attachments)
    .map((item) => {
      const input = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
      const url = typeof input.url === "string" ? input.url.trim() : "";
      if (!/^https:\/\/res\.cloudinary\.com\//.test(url) && !/^https:\/\//.test(url)) return null;
      const mime = typeof input.mime === "string" ? input.mime.slice(0, 120) : "application/octet-stream";
      return {
        kind: attachmentKind(mime),
        url: url.slice(0, 600),
        name: typeof input.name === "string" ? input.name.slice(0, 200) : "file",
        size: typeof input.size === "number" && input.size > 0 ? Math.round(input.size) : 0,
        mime,
      } satisfies Attachment;
    })
    .filter(Boolean) as Attachment[];
}

async function mentionsIn(text: string, conversation: ConversationDocument, senderId: string): Promise<string[]> {
  if (!text.includes("@")) return [];
  const people = await loadPeople(conversation.memberIds);
  const lower = text.toLowerCase();
  const others = conversation.memberIds.filter((id) => id !== senderId);
  if (conversation.type === "group" && /(^|\s)@(all|everyone)\b/i.test(text)) return others;
  return others.filter((id) => {
    const name = people.get(id)?.username.toLowerCase();
    if (!name) return false;
    const index = lower.indexOf(`@${name}`);
    if (index < 0) return false;
    const after = lower[index + name.length + 1];
    return !after || !/[a-z0-9._-]/.test(after);
  });
}

function cleanPoll(value: unknown): Poll | null {
  const input = (value && typeof value === "object" ? value : null) as Record<string, unknown> | null;
  if (!input) return null;
  const question = typeof input.question === "string" ? input.question.trim().slice(0, CHAT_LIMITS.pollQuestion) : "";
  const raw = Array.isArray(input.options) ? input.options : [];
  const seen = new Set<string>();
  const options = raw
    .map((option) => (typeof option === "string" ? option.trim().slice(0, CHAT_LIMITS.pollOption) : ""))
    .filter((option) => option && !seen.has(option.toLowerCase()) && seen.add(option.toLowerCase()))
    .slice(0, CHAT_LIMITS.pollOptions)
    .map((text) => ({ id: new ObjectId().toHexString().slice(-8), text, voterIds: [] as string[] }));
  if (!question || options.length < 2) return null;
  return { question, options, multiple: input.multiple === true, closed: false };
}

const SHARE_KINDS: ShareKind[] = ["event", "todo", "note", "file"];

function cleanFileRef(kind: unknown, value: unknown): NonNullable<SharedItem["data"]["file"]> | undefined {
  if (kind !== "file" || !value || typeof value !== "object") return undefined;
  const file = value as Record<string, unknown>;
  if (typeof file.id !== "string" || !ObjectId.isValid(file.id)) return undefined;
  return { id: file.id, kind: file.kind === "sheet" ? "sheet" : "doc", access: file.access === "edit" ? "edit" : "view" };
}

function cleanShare(value: unknown, senderId: string): SharedItem | null {
  const input = (value && typeof value === "object" ? value : null) as Record<string, unknown> | null;
  if (!input || !SHARE_KINDS.includes(input.kind as ShareKind)) return null;
  const data = (input.data && typeof input.data === "object" ? input.data : {}) as Record<string, unknown>;
  if (input.kind === "file" && !cleanFileRef("file", data.file)) return null;
  const str = (key: string, max: number) => (typeof data[key] === "string" ? (data[key] as string).slice(0, max) : undefined);
  const title = str("title", 160)?.trim() ?? "";
  const body = str("body", 20000);
  if (!title && !body) return null;
  return {
    kind: input.kind as ShareKind,
    data: {
      title,
      start: str("start", 40),
      end: str("end", 40),
      allDay: typeof data.allDay === "boolean" ? data.allDay : undefined,
      location: str("location", 200),
      notes: str("notes", 4000),
      dueAt: typeof data.dueAt === "string" ? data.dueAt.slice(0, 40) : null,
      important: typeof data.important === "boolean" ? data.important : undefined,
      body,
      color: str("color", 20),
      reminderMinutes: typeof data.reminderMinutes === "number" ? data.reminderMinutes : null,
      file: cleanFileRef(input.kind, data.file),
    },
    savedBy: [senderId],
  };
}

export async function sendMessage(
  conversation: ConversationDocument,
  senderId: string,
  input: Record<string, unknown>,
  notice = false,
): Promise<ChatResult<ChatMessage>> {
  const text = typeof input.text === "string" ? input.text.replace(/\s+$/g, "").slice(0, CHAT_LIMITS.text) : "";
  const attachments = cleanAttachments(input.attachments);
  const poll = input.poll ? cleanPoll(input.poll) : null;
  const share = input.share ? cleanShare(input.share, senderId) : null;

  if (input.poll && !poll) return fail("A poll needs a question and at least two options.", 422);
  if (input.share && !share) return fail("That item can't be shared.", 422);
  if (!text.trim() && !attachments.length && !poll && !share) return fail("Write a message first.", 422);

  let replyToId: string | null = null;
  if (typeof input.replyToId === "string" && ObjectId.isValid(input.replyToId)) {
    const reply = await (await messages()).findOne({ _id: new ObjectId(input.replyToId), conversationId: String(conversation._id) });
    replyToId = reply ? input.replyToId : null;
  }

  const type: MessageType = poll ? "poll" : share ? "share" : "text";
  const message = await insertMessage(conversation, senderId, {
    type,
    text: poll || share ? "" : text,
    attachments: poll || share ? [] : attachments,
    mentions: poll || share ? [] : await mentionsIn(text, conversation, senderId),
    replyToId,
    poll,
    share,
  }, notice);
  return { ok: true, value: message };
}

async function loadMessage(conversation: ConversationDocument, messageId: string) {
  const _id = oid(messageId);
  if (!_id) return null;
  return (await messages()).findOne({ _id, conversationId: String(conversation._id) });
}

async function broadcastUpdate(conversation: ConversationDocument, doc: MessageDocument) {
  const view = await messageView(doc);
  await publish(conversation.memberIds, { kind: "message.update", conversationId: String(conversation._id), message: view });
  return view;
}

/** Edit, react, vote, close a poll, pin, or mark a shared item saved. */
export async function updateMessage(
  conversation: ConversationDocument,
  viewerId: string,
  messageId: string,
  input: Record<string, unknown>,
): Promise<ChatResult<ChatMessage>> {
  const collection = await messages();
  const doc = await loadMessage(conversation, messageId);
  if (!doc) return fail("We couldn't find this message.", 404);
  if (doc.deletedAt) return fail("This message was unsent.", 409);
  const action = input.action;

  if (action === "edit") {
    if (doc.senderId !== viewerId) return fail("You can only edit your own messages.", 403);
    if (doc.type !== "text") return fail("Only text messages can be edited.", 422);
    const text = typeof input.text === "string" ? input.text.replace(/\s+$/g, "").slice(0, CHAT_LIMITS.text) : "";
    if (!text.trim() && !doc.attachments.length) return fail("The message can't be empty.", 422);
    const mentions = await mentionsIn(text, conversation, viewerId);
    await collection.updateOne({ _id: doc._id }, { $set: { text, mentions, editedAt: new Date() } });
    const fresh = { ...doc, text, mentions, editedAt: new Date() };
    if (conversation.lastMessage?.id === messageId) {
      const preview = previewText({ type: doc.type, text, attachments: doc.attachments, poll: doc.poll, share: doc.share, deletedAt: null });
      await (await conversations()).updateOne({ _id: conversation._id }, { $set: { "lastMessage.text": preview.slice(0, 160) } });
    }
    return { ok: true, value: await broadcastUpdate(conversation, fresh) };
  }

  if (action === "react") {
    const emoji = typeof input.emoji === "string" ? input.emoji.trim().slice(0, 16) : "";
    if (!emoji) return fail("Pick an emoji.", 422);
    const reactions = doc.reactions.map((reaction) => ({ ...reaction, userIds: [...reaction.userIds] }));
    const current = reactions.find((reaction) => reaction.emoji === emoji);
    if (current?.userIds.includes(viewerId)) current.userIds = current.userIds.filter((id) => id !== viewerId);
    else if (current) current.userIds.push(viewerId);
    else reactions.push({ emoji, userIds: [viewerId] });
    const next = reactions.filter((reaction) => reaction.userIds.length).slice(0, 20);
    await collection.updateOne({ _id: doc._id }, { $set: { reactions: next } });
    return { ok: true, value: await broadcastUpdate(conversation, { ...doc, reactions: next }) };
  }

  if (action === "vote") {
    if (!doc.poll) return fail("This is not a poll.", 422);
    if (doc.poll.closed) return fail("This poll is closed.", 409);
    const optionId = typeof input.optionId === "string" ? input.optionId : "";
    const target = doc.poll.options.find((option) => option.id === optionId);
    if (!target) return fail("Pick an option.", 422);
    const options = doc.poll.options.map((option) => {
      const voted = option.voterIds.includes(viewerId);
      if (option.id === optionId) {
        return { ...option, voterIds: voted ? option.voterIds.filter((id) => id !== viewerId) : [...option.voterIds, viewerId] };
      }
      return doc.poll?.multiple ? option : { ...option, voterIds: option.voterIds.filter((id) => id !== viewerId) };
    });
    const poll = { ...doc.poll, options };
    await collection.updateOne({ _id: doc._id }, { $set: { poll } });
    return { ok: true, value: await broadcastUpdate(conversation, { ...doc, poll }) };
  }

  if (action === "addOption") {
    if (!doc.poll) return fail("This is not a poll.", 422);
    if (doc.poll.closed) return fail("This poll is closed.", 409);
    const text = typeof input.text === "string" ? input.text.trim().slice(0, CHAT_LIMITS.pollOption) : "";
    if (!text) return fail("Write the option first.", 422);
    if (doc.poll.options.length >= CHAT_LIMITS.pollOptions) return fail("This poll is full.", 409);
    if (doc.poll.options.some((option) => option.text.toLowerCase() === text.toLowerCase())) return fail("That option is already there.", 409);
    const poll = { ...doc.poll, options: [...doc.poll.options, { id: new ObjectId().toHexString().slice(-8), text, voterIds: [] }] };
    await collection.updateOne({ _id: doc._id }, { $set: { poll } });
    return { ok: true, value: await broadcastUpdate(conversation, { ...doc, poll }) };
  }

  if (action === "closePoll") {
    if (!doc.poll) return fail("This is not a poll.", 422);
    if (doc.senderId !== viewerId && !canManage(conversation, viewerId)) return fail("Only the person who made the poll can close it.", 403);
    const poll = { ...doc.poll, closed: !doc.poll.closed };
    await collection.updateOne({ _id: doc._id }, { $set: { poll } });
    return { ok: true, value: await broadcastUpdate(conversation, { ...doc, poll }) };
  }

  if (action === "pin" || action === "unpin") {
    if (doc.type === "system") return fail("System notes can't be pinned.", 422);
    const pinned = conversation.pinned.some((pin) => pin.messageId === messageId);
    const coll = await conversations();
    if (action === "pin") {
      if (pinned) return fail("This message is already pinned.", 409);
      if (conversation.pinned.length >= CHAT_LIMITS.pins) return fail(`You can pin ${CHAT_LIMITS.pins} messages at most. Unpin one first.`, 409);
      await coll.updateOne({ _id: conversation._id }, { $push: { pinned: { messageId, pinnedBy: viewerId, pinnedAt: new Date() } } });
      await systemMessage(conversation, viewerId, "pinned a message");
    } else {
      if (!pinned) return fail("This message is not pinned.", 409);
      await coll.updateOne({ _id: conversation._id }, { $pull: { pinned: { messageId } } });
    }
    await touchConversation(conversation);
    return { ok: true, value: await messageView(doc) };
  }

  if (action === "saved") {
    if (!doc.share) return fail("Nothing to save here.", 422);
    if (doc.share.savedBy.includes(viewerId)) return { ok: true, value: await messageView(doc) };
    const share = { ...doc.share, savedBy: [...doc.share.savedBy, viewerId] };
    await collection.updateOne({ _id: doc._id }, { $set: { share } });
    return { ok: true, value: await broadcastUpdate(conversation, { ...doc, share }) };
  }

  return fail("Unknown action.", 422);
}

/** Unsend: the message stays as a placeholder for everyone. */
export async function unsendMessage(conversation: ConversationDocument, viewerId: string, messageId: string): Promise<ChatResult<ChatMessage>> {
  const doc = await loadMessage(conversation, messageId);
  if (!doc) return fail("We couldn't find this message.", 404);
  if (doc.senderId !== viewerId) return fail("You can only unsend your own messages.", 403);
  if (doc.deletedAt) return fail("This message was already unsent.", 409);
  const deletedAt = new Date();
  await (await messages()).updateOne({ _id: doc._id }, { $set: { deletedAt, text: "", attachments: [], poll: null, share: null, reactions: [] } });
  /* Unsent photos, videos and files are deleted from the cloud as well. */
  releaseRemoved(doc.attachments, null);
  const coll = await conversations();
  if (conversation.pinned.some((pin) => pin.messageId === messageId)) {
    await coll.updateOne({ _id: conversation._id }, { $pull: { pinned: { messageId } } });
  }
  if (conversation.lastMessage?.id === messageId) {
    await coll.updateOne({ _id: conversation._id }, { $set: { "lastMessage.text": "Message unsent" } });
  }
  await touchConversation(conversation);
  return { ok: true, value: await broadcastUpdate(conversation, { ...doc, deletedAt }) };
}

export async function findMessage(conversation: ConversationDocument, messageId: string): Promise<MessageDocument | null> {
  return loadMessage(conversation, messageId);
}

export async function pinnedMessages(conversation: ConversationDocument): Promise<ChatMessage[]> {
  const ids = conversation.pinned.map((pin) => pin.messageId).filter(ObjectId.isValid);
  if (!ids.length) return [];
  const docs = await (await messages()).find({ _id: { $in: ids.map((id) => new ObjectId(id)) } }).toArray();
  const order = new Map(conversation.pinned.map((pin, index) => [pin.messageId, index]));
  docs.sort((a, b) => (order.get(String(b._id)) ?? 0) - (order.get(String(a._id)) ?? 0));
  return messageViews(docs);
}
