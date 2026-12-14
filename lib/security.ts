import { createHmac } from "node:crypto";
import type { Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";

/* Limits on repeated tries, and a log of security events. People and addresses
   are stored as scrambled marks, never in the clear. */

type LimitDocument = { _id: string; count: number; expiresAt: Date };
type LogDocument = { event: SecurityEvent; who: string; from: string; at: Date };
export type SecurityEvent = "sign-in" | "sign-in failed" | "sign-in blocked" | "register" | "register blocked" | "password removed" | "upload blocked";

const MINUTE = 60_000;
const LOG_DAYS = 90;

/** How many tries fit in one window. */
export const LIMITS = {
  signInPair: { max: 10, window: 15 * MINUTE },
  signInEmail: { max: 50, window: 15 * MINUTE },
  signInAddress: { max: 100, window: 15 * MINUTE },
  register: { max: 20, window: 60 * MINUTE },
  signupCodePair: { max: 5, window: 60 * MINUTE },
  signupCodeEmail: { max: 15, window: 60 * MINUTE },
  signupConfirm: { max: 60, window: 60 * MINUTE },
  upload: { max: 60, window: 10 * MINUTE },
} as const;
type LimitName = keyof typeof LIMITS;

let indexes: Promise<void> | undefined;

async function collections(): Promise<{ limits: Collection<LimitDocument>; log: Collection<LogDocument> }> {
  const db = await getDatabase();
  const limits = db.collection<LimitDocument>("security_limits");
  const log = db.collection<LogDocument>("security_log");
  indexes ??= (async () => {
    await limits.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    await log.createIndex({ at: 1 }, { expireAfterSeconds: LOG_DAYS * 86_400 });
  })().catch((error) => {
    indexes = undefined;
    throw error;
  });
  await indexes;
  return { limits, log };
}

export const mark = (value: string) => createHmac("sha256", process.env.AUTH_SECRET ?? "").update(value).digest("base64url").slice(0, 22);

export function addressOf(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
}

const keyOf = (name: LimitName, who: string) => `${name}:${mark(who)}:${Math.floor(Date.now() / LIMITS[name].window)}`;

/** Counts one try. false once this window is full. */
export async function take(name: LimitName, who: string): Promise<boolean> {
  const { limits } = await collections();
  const { max, window } = LIMITS[name];
  const _id = keyOf(name, who);
  const add = () => limits.findOneAndUpdate({ _id }, { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + window) } }, { upsert: true, returnDocument: "after" });
  /* Two first tries at the same moment may both insert. The second one counts on. */
  const row = await add().catch((error: { code?: number }) => {
    if (error.code === 11000) return add();
    throw error;
  });
  return (row?.count ?? 1) <= max;
}

/** Forgets the tries of this window, after a correct password. */
export async function release(name: LimitName, who: string): Promise<void> {
  await (await collections()).limits.deleteOne({ _id: keyOf(name, who) });
}

/** Never throws: a log that fails must not stop the action it describes. */
export async function logSecurity(event: SecurityEvent, who: string, from: string): Promise<void> {
  try {
    await (await collections()).log.insertOne({ event, who: mark(who), from: mark(from), at: new Date() });
  } catch (error) {
    console.error("[security]", error instanceof Error ? error.message : error);
  }
}
