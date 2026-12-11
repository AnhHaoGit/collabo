import { ObjectId, type ChangeStream, type Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import type { ChatEvent } from "@/lib/chat-types";

/**
 * Live chat events go through a small capped-in-time collection. Every server
 * instance watches it (change stream, or polling when the database can't
 * stream), so this works with one server or many.
 */
type EventDocument = {
  _id?: ObjectId;
  userIds: string[];
  event: ChatEvent;
  createdAt: Date;
};

type PresenceDocument = { _id: string; at: Date };

const EVENTS = "chat_events";
const PRESENCE = "chat_presence";

let ready: Promise<void> | undefined;

async function setup() {
  if (!ready) {
    ready = (async () => {
      const db = await getDatabase();
      await Promise.all([
        db.collection(EVENTS).createIndex({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 }),
        db.collection(EVENTS).createIndex({ userIds: 1, _id: 1 }),
      ]);
    })().catch((error) => {
      ready = undefined;
      throw error;
    });
  }
  await ready;
}

async function events(): Promise<Collection<EventDocument>> {
  await setup();
  return (await getDatabase()).collection<EventDocument>(EVENTS);
}

async function presence(): Promise<Collection<PresenceDocument>> {
  return (await getDatabase()).collection<PresenceDocument>(PRESENCE);
}

export async function publish(userIds: string[], event: ChatEvent): Promise<void> {
  const unique = [...new Set(userIds)].filter(Boolean);
  if (!unique.length) return;
  try {
    await (await events()).insertOne({ userIds: unique, event, createdAt: new Date() });
  } catch (error) {
    console.error("[chat] publish failed:", error instanceof Error ? error.message : error);
  }
}

export async function touchPresence(userId: string): Promise<void> {
  await (await presence()).updateOne({ _id: userId }, { $set: { at: new Date() } }, { upsert: true });
}

export async function presenceOf(userIds: string[]): Promise<Map<string, Date>> {
  if (!userIds.length) return new Map();
  const docs = await (await presence()).find({ _id: { $in: userIds } }).toArray();
  return new Map(docs.map((doc) => [doc._id, doc.at]));
}

/** Calls `onEvent` for every new event for this member until `signal` aborts. */
export async function subscribe(
  userId: string,
  signal: AbortSignal,
  onEvent: (event: ChatEvent) => void,
): Promise<void> {
  const collection = await events();
  let lastId = new ObjectId();
  let stream: ChangeStream | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;

  const startPolling = () => {
    if (timer || signal.aborted) return;
    timer = setInterval(async () => {
      try {
        const docs = await collection
          .find({ userIds: userId, _id: { $gt: lastId } })
          .sort({ _id: 1 })
          .limit(100)
          .toArray();
        for (const doc of docs) {
          lastId = doc._id as ObjectId;
          onEvent(doc.event);
        }
      } catch {
        /* Try again on the next tick. */
      }
    }, 1500);
  };

  try {
    stream = collection.watch(
      [{ $match: { operationType: "insert", "fullDocument.userIds": userId } }],
      { fullDocument: "updateLookup" },
    );
    stream.on("change", (change) => {
      if (change.operationType === "insert") {
        const doc = change.fullDocument as EventDocument;
        if (doc._id) lastId = doc._id;
        onEvent(doc.event);
      }
    });
    stream.on("error", () => {
      void stream?.close().catch(() => undefined);
      stream = null;
      startPolling();
    });
  } catch {
    startPolling();
  }

  signal.addEventListener(
    "abort",
    () => {
      if (timer) clearInterval(timer);
      void stream?.close().catch(() => undefined);
    },
    { once: true },
  );
}
