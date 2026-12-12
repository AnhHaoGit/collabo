import { ObjectId, type Collection } from "mongodb";
import { readDueBrands } from "@/lib/db/campaign-awareness";
import { readDuePosts } from "@/lib/db/campaign-posts";
import { getDatabase } from "@/lib/mongodb";
import type { SocialStat } from "@/lib/profile";
import { SocialFetchError, readSocialAccount } from "@/lib/social-fetch";
import { parseSocialLink } from "@/lib/social-links";
import type { SocialAccountStats, SocialAverages, SocialHistoryPoint, SocialPost, SocialStats, SocialStatus } from "@/lib/social-types";

type AccountDocument = SocialAverages & {
  userId: string;
  key: string;
  platform: string;
  handle: string;
  url: string;
  status: SocialStatus;
  followers: number | null;
  totalLikes: number | null;
  postCount: number | null;
  posts: SocialPost[];
  fetchedAt: Date | null;
  checkedAt: Date | null;
  /** When to read it next. A reader pushes this forward first, so two servers never read the same account. */
  nextAt: Date;
  failures: number;
};

type HistoryDocument = SocialHistoryPoint & { userId: string };

const HOUR = 3_600_000;
const REFRESH_EVERY = 24 * HOUR;
const CLAIM = 5 * 60_000;
/** Manual refresh, per account. */
const COOLDOWN = 30 * 60_000;
const HISTORY_DAYS = 365;

declare global {
  var _collaboSocialTimer: ReturnType<typeof setInterval> | undefined;
  var _collaboSocialRunning: boolean | undefined;
}

let indexes: Promise<void> | undefined;

async function collections(): Promise<{ accounts: Collection<AccountDocument>; history: Collection<HistoryDocument> }> {
  const db = await getDatabase();
  const accounts = db.collection<AccountDocument>("social_accounts");
  const history = db.collection<HistoryDocument>("social_history");
  indexes ??= (async () => {
    await accounts.createIndex({ userId: 1, key: 1 }, { unique: true });
    await accounts.createIndex({ nextAt: 1 });
    await history.createIndex({ userId: 1, key: 1, day: 1 }, { unique: true });
  })().catch((error) => {
    indexes = undefined;
    throw error;
  });
  await indexes;
  return { accounts, history };
}

const enabled = () => process.env.SOCIAL_STATS !== "off";
const iso = (value: Date | null) => (value ? value.toISOString() : "");

/** Calendar day in Vietnam, where the audience is. */
function dayOf(date: Date): string {
  return date.toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
}

/* ------------------------------------------------------------------ */
/* Numbers worked out from recent posts                                */
/* ------------------------------------------------------------------ */

function average(values: (number | null)[]): number | null {
  const known = values.filter((value): value is number => value !== null);
  return known.length ? Math.round(known.reduce((sum, value) => sum + value, 0) / known.length) : null;
}

export function averagesOf(posts: SocialPost[]): SocialAverages {
  const recent = posts.slice(0, 12);
  /* Pinned old posts would stretch the period, so the oldest fifth is left out. */
  const times = posts.filter((post) => post.publishedAt).map((post) => Date.parse(post.publishedAt)).sort((a, b) => b - a);
  const kept = times.slice(0, Math.max(3, Math.ceil(times.length * 0.8)));
  const weeks = kept.length >= 3 ? Math.max((kept[0] - kept[kept.length - 1]) / (7 * 24 * HOUR), 1 / 7) : 0;
  return {
    avgViews: average(recent.map((post) => post.views)),
    avgLikes: average(recent.map((post) => post.likes)),
    avgComments: average(recent.map((post) => post.comments)),
    postsPerWeek: weeks ? Math.min(Math.round(((kept.length - 1) / weeks) * 10) / 10, 100) : null,
  };
}

/* ------------------------------------------------------------------ */
/* Which accounts are followed                                         */
/* ------------------------------------------------------------------ */

/** Matches the followed accounts to the links on a profile. New links are read first. */
export async function syncSocialAccounts(userId: string, platforms: SocialStat[]): Promise<void> {
  const { accounts } = await collections();
  const linked = platforms.flatMap((item) => {
    const account = parseSocialLink(item.platform, item.url);
    return account ? [{ ...account, url: item.url }] : [];
  });

  await accounts.deleteMany({ userId, key: { $nin: linked.map((item) => item.key) } });
  for (const { key, platform, handle, url } of linked) {
    await accounts.updateOne(
      { userId, key },
      {
        $set: { url, handle, platform },
        $setOnInsert: {
          status: "pending", followers: null, totalLikes: null, postCount: null, posts: [],
          avgViews: null, avgLikes: null, avgComments: null, postsPerWeek: null,
          fetchedAt: null, checkedAt: null, nextAt: new Date(), failures: 0,
        },
      },
      { upsert: true },
    );
  }
}

/* ------------------------------------------------------------------ */
/* Reading                                                             */
/* ------------------------------------------------------------------ */

/** Search, filters and cards read the numbers from the profile itself. */
async function writeToProfile(document: AccountDocument, values: Omit<SocialStat, "platform" | "url">) {
  if (!ObjectId.isValid(document.userId)) return;
  const set = Object.fromEntries(Object.entries(values).map(([field, value]) => [`kol.platforms.$[item].${field}`, value]));
  await (await getDatabase()).collection("users").updateOne(
    { _id: new ObjectId(document.userId), "kol.platforms.url": document.url },
    { $set: set },
    { arrayFilters: [{ "item.platform": document.platform, "item.url": document.url }] },
  );
}

async function readOne(document: AccountDocument): Promise<void> {
  const { accounts, history } = await collections();
  const where = { userId: document.userId, key: document.key };
  const now = new Date();

  try {
    const reading = await readSocialAccount(document);
    /* YouTube only gives "2 weeks ago": the first estimate is the closest one. */
    const known = new Map(document.posts.map((post) => [post.id, post.publishedAt]));
    const posts = reading.posts
      .map((post) => ({ ...post, publishedAt: known.get(post.id) || post.publishedAt }))
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    const averages = averagesOf(posts);

    const saved = await accounts.updateOne(where, {
      $set: { ...reading, ...averages, posts, status: "ok", fetchedAt: now, checkedAt: now, failures: 0, nextAt: new Date(now.getTime() + REFRESH_EVERY) },
    });
    /* The link was removed while it was being read. */
    if (!saved.matchedCount) return;

    await history.updateOne(
      { ...where, day: dayOf(now) },
      { $set: { followers: reading.followers, avgViews: averages.avgViews } },
      { upsert: true },
    );
    await writeToProfile(document, { followers: reading.followers, ...averages, updatedAt: now.toISOString() });
  } catch (error) {
    if (!(error instanceof SocialFetchError)) console.error("[social]", error instanceof Error ? error.message : error);
    const failures = document.failures + 1;
    /* One slow answer is common, so the first retry comes soon. */
    const retrySoon = failures === 1 && !(error instanceof SocialFetchError && error.status !== "unreadable");
    const wait = retrySoon ? 10 * 60_000 : Math.min(6 * HOUR * 2 ** (failures - 1), 7 * REFRESH_EVERY);
    /* The last good numbers stay; the status says they are old. */
    await accounts.updateOne(where, {
      $set: { status: error instanceof SocialFetchError ? error.status : "unreadable", checkedAt: now, failures, nextAt: new Date(now.getTime() + wait) },
    });
    /* Numbers typed in before this existed do not stay on an account nobody can find. */
    if (!document.fetchedAt && error instanceof SocialFetchError && error.status === "not-found") {
      await writeToProfile(document, { followers: null, avgLikes: null, avgViews: null, avgComments: null, postsPerWeek: null, updatedAt: "" });
    }
  }
}

/** Reads the accounts that are due, one after the other. */
export async function readDueAccounts({ userId, limit }: { userId?: string; limit: number }): Promise<number> {
  if (!enabled()) return 0;
  const { accounts } = await collections();
  let done = 0;
  while (done < limit) {
    const now = new Date();
    const document = await accounts.findOneAndUpdate(
      { ...(userId ? { userId } : {}), nextAt: { $lte: now } },
      { $set: { nextAt: new Date(now.getTime() + CLAIM) } },
      { sort: { nextAt: 1 } },
    );
    if (!document) break;
    await readOne(document);
    done += 1;
    /* Be gentle with the platforms. */
    if (done < limit) await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  return done;
}

/** The creator asked for fresh numbers. Accounts read in the last half hour are skipped. */
export async function refreshSocialAccounts(userId: string): Promise<number> {
  const { accounts } = await collections();
  const now = new Date();
  const due = await accounts.updateMany(
    { userId, $or: [{ checkedAt: null }, { checkedAt: { $lt: new Date(now.getTime() - COOLDOWN) } }] },
    { $set: { nextAt: now } },
  );
  if (!due.matchedCount) return 0;
  return readDueAccounts({ userId, limit: due.matchedCount });
}

/** Keeps every account up to date while the server runs. */
export function startSocialStatsLoop() {
  if (global._collaboSocialTimer || !enabled()) return;
  global._collaboSocialTimer = setInterval(async () => {
    if (global._collaboSocialRunning) return;
    global._collaboSocialRunning = true;
    try {
      await readDueAccounts({ limit: 10 });
      await readDuePosts({ limit: 10 });
      await readDueBrands({ limit: 10 });
    } catch (error) {
      console.error("[social]", error instanceof Error ? error.message : error);
    } finally {
      global._collaboSocialRunning = false;
    }
  }, 5 * 60_000);
}

/* ------------------------------------------------------------------ */
/* Showing                                                             */
/* ------------------------------------------------------------------ */

export async function socialStatsOf(userId: string, viewerId: string): Promise<SocialStats> {
  const { accounts, history } = await collections();
  const documents = await accounts.find({ userId }).toArray();
  const keys = documents.map((document) => document.key);
  const since = dayOf(new Date(Date.now() - HISTORY_DAYS * 24 * HOUR));
  const points = await history.find({ userId, key: { $in: keys }, day: { $gte: since } }).sort({ day: 1 }).toArray();
  const cooled = Date.now() - COOLDOWN;

  return {
    accounts: documents
      .map((document): SocialAccountStats => ({
        key: document.key,
        platform: document.platform,
        handle: document.handle,
        url: document.url,
        status: document.status,
        followers: document.followers,
        totalLikes: document.totalLikes,
        postCount: document.postCount,
        posts: document.posts,
        avgViews: document.avgViews,
        avgLikes: document.avgLikes,
        avgComments: document.avgComments,
        postsPerWeek: document.postsPerWeek,
        fetchedAt: iso(document.fetchedAt),
        checkedAt: iso(document.checkedAt),
      }))
      .sort((a, b) => (b.followers ?? -1) - (a.followers ?? -1)),
    history: points.map(({ key, day, followers, avgViews }) => ({ key, day, followers, avgViews })),
    canRefresh: userId === viewerId && enabled() && documents.some((document) => !document.checkedAt || document.checkedAt.getTime() < cooled),
  };
}
