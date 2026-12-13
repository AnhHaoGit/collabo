import { ObjectId, type Collection } from "mongodb";
import { campaignIsPro } from "@/lib/db/plans";
import { FREE } from "@/lib/plans";
import { getDatabase } from "@/lib/mongodb";
import { peopleMap } from "@/lib/db/documents";
import { canSubmit, logAction, type Result, type Space } from "@/lib/db/workspace";
import { findPost, readPost } from "@/lib/post-fetch";
import { SocialFetchError } from "@/lib/social-fetch";
import type { PostLink } from "@/lib/post-links";
import type { SocialStatus } from "@/lib/social-types";
import { dayIn, zoneOf } from "@/lib/zone";
import { NO_NUMBERS, POST_LIMITS, POST_METRICS, type AddPostsResult, type CampaignPosts, type PostHistoryPoint, type PostNumbers } from "@/lib/post-types";

type PostDocument = PostLink & {
  _id?: ObjectId;
  campaignId: string;
  creatorId: string;
  addedBy: string;
  title: string;
  publishedAt: string;
  status: SocialStatus;
  numbers: PostNumbers;
  fetchedAt: Date | null;
  checkedAt: Date | null;
  /** The last time someone asked for fresh numbers. Older checks do not answer it. */
  askedAt: Date;
  /** When to read it next. A reader pushes this forward first, so two servers never read the same post. */
  nextAt: Date;
  failures: number;
  createdAt: Date;
};

type HistoryDocument = PostHistoryPoint & { campaignId: string };

const HOUR = 3_600_000;
const REFRESH_EVERY = 24 * HOUR;
const CLAIM = 5 * 60_000;
/** Manual refresh, per post. */
const COOLDOWN = 30 * 60_000;
const HISTORY_DAYS = 120;

let indexes: Promise<void> | undefined;

async function collections(): Promise<{ posts: Collection<PostDocument>; history: Collection<HistoryDocument> }> {
  const db = await getDatabase();
  const posts = db.collection<PostDocument>("campaign_posts");
  const history = db.collection<HistoryDocument>("campaign_post_history");
  indexes ??= (async () => {
    await posts.createIndex({ campaignId: 1, key: 1 }, { unique: true });
    await posts.createIndex({ nextAt: 1 });
    await history.createIndex({ postId: 1, day: 1 }, { unique: true });
    await history.createIndex({ campaignId: 1, day: 1 });
  })().catch((error) => {
    indexes = undefined;
    throw error;
  });
  await indexes;
  return { posts, history };
}

const enabled = () => process.env.SOCIAL_STATS !== "off";
const fail = (error: string, status = 422) => ({ ok: false as const, error, status });

/* ------------------------------------------------------------------ */
/* Reading                                                             */
/* ------------------------------------------------------------------ */

async function readOne(post: PostDocument, zone: string): Promise<void> {
  const { posts, history } = await collections();
  const now = new Date();
  try {
    const reading = await readPost(post);
    /* A number that is missing today keeps its last known value. */
    const numbers = { ...NO_NUMBERS };
    for (const metric of POST_METRICS) numbers[metric] = reading.numbers[metric] ?? post.numbers[metric];
    const saved = await posts.updateOne(
      { _id: post._id },
      {
        $set: {
          title: reading.title || post.title,
          publishedAt: reading.publishedAt || post.publishedAt,
          numbers, status: "ok", fetchedAt: now, checkedAt: now, failures: 0, nextAt: new Date(now.getTime() + REFRESH_EVERY),
        },
      },
    );
    /* The post was removed while it was being read. */
    if (!saved.matchedCount) return;
    await history.updateOne({ postId: String(post._id), day: dayIn(zone, now) }, { $set: { ...numbers, campaignId: post.campaignId } }, { upsert: true });
  } catch (error) {
    if (!(error instanceof SocialFetchError)) console.error("[posts]", error instanceof Error ? error.message : error);
    const status = error instanceof SocialFetchError ? error.status : "unreadable";
    const failures = post.failures + 1;
    /* One slow answer is common, so the first retry comes soon. Never less than once a day after that. */
    const wait = failures === 1 && status === "unreadable" ? 10 * 60_000 : Math.min(6 * HOUR * failures, REFRESH_EVERY);
    await posts.updateOne({ _id: post._id }, { $set: { status, checkedAt: now, failures, nextAt: new Date(now.getTime() + wait) } });
  }
}

/** Reads the posts that are due, one after the other. */
export async function readDuePosts({ campaignId, limit }: { campaignId?: string; limit: number }): Promise<void> {
  if (!enabled()) return;
  const { posts, history } = await collections();
  const campaigns = (await getDatabase()).collection<Space["campaign"]>("campaigns");
  for (let done = 0; done < limit; done += 1) {
    const now = new Date();
    const post = await posts.findOneAndUpdate(
      { ...(campaignId ? { campaignId } : {}), nextAt: { $lte: now } },
      { $set: { nextAt: new Date(now.getTime() + CLAIM) } },
      { sort: { nextAt: 1 } },
    );
    if (!post) return;
    /* The campaign was deleted: nobody can see these numbers any more. */
    const campaign = await campaigns.findOne({ _id: new ObjectId(post.campaignId) }, { projection: { "fields.overview.timezone": 1 } });
    if (!campaign) {
      await posts.deleteMany({ campaignId: post.campaignId });
      await history.deleteMany({ campaignId: post.campaignId });
      continue;
    }
    await readOne(post, zoneOf(campaign.fields));
    /* Be gentle with the platforms. */
    if (done < limit - 1) await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

export async function listPosts(space: Space): Promise<CampaignPosts> {
  const { posts, history } = await collections();
  const pro = await campaignIsPro(space.campaign);
  const since = dayIn(zoneOf(space.campaign.fields), new Date(Date.now() - (pro ? HISTORY_DAYS : FREE.historyDays) * 24 * HOUR));
  const [rows, points] = await Promise.all([
    posts.find({ campaignId: space.id }).sort({ createdAt: -1 }).limit(POST_LIMITS.perCampaign).toArray(),
    history.find({ campaignId: space.id, day: { $gte: since } }).sort({ day: 1 }).toArray(),
  ]);
  const people = await peopleMap(rows.map((row) => row.creatorId));
  const cooled = Date.now() - COOLDOWN;
  const reading = (row: PostDocument) => enabled() && (!row.checkedAt || row.checkedAt < row.askedAt);

  return {
    posts: rows.map((row) => ({
      id: String(row._id),
      platform: row.platform,
      url: row.url,
      title: row.title,
      publishedAt: row.publishedAt,
      creator: people.get(row.creatorId) ?? null,
      status: row.status,
      numbers: row.numbers,
      fetchedAt: row.fetchedAt?.toISOString() ?? "",
      reading: reading(row),
      createdAt: row.createdAt.toISOString(),
      canDelete: space.lead || row.creatorId === space.viewer.id || row.addedBy === space.viewer.id,
    })),
    history: points.map(({ postId, day, views, likes, comments, shares, saves }) => ({ postId, day, views, likes, comments, shares, saves })),
    pro,
    canAdd: canSubmit(space),
    canAddForOthers: canSubmit(space) && space.me.origin !== "kol",
    canRefresh: enabled() && rows.some((row) => !reading(row) && row.checkedAt && row.checkedAt.getTime() < cooled),
  };
}

export async function addPosts(space: Space, input: Record<string, unknown>): Promise<Result<AddPostsResult>> {
  if (!canSubmit(space)) return fail("Creators, agencies and Campaign Leads add post links here.", 403);
  const links = [...new Set((Array.isArray(input.links) ? input.links : []).filter((link): link is string => typeof link === "string").map((link) => link.trim().slice(0, 1000)).filter(Boolean))];
  if (!links.length) return fail("Paste at least one link.");
  if (links.length > POST_LIMITS.perRequest) return fail(`Add up to ${POST_LIMITS.perRequest} links at a time.`);

  let creatorId = space.viewer.id;
  if (typeof input.creatorId === "string" && input.creatorId && input.creatorId !== creatorId) {
    if (space.me.origin === "kol") return fail("You can only add your own posts.", 403);
    const creator = space.campaign.members.find((member) => member.userId === input.creatorId && member.origin !== "brand");
    if (!creator) return fail("Pick a creator of this campaign.");
    creatorId = creator.userId;
  }

  const { posts } = await collections();
  const room = POST_LIMITS.perCampaign - (await posts.countDocuments({ campaignId: space.id }));
  if (links.length > room) return fail(`A campaign can follow up to ${POST_LIMITS.perCampaign} posts.`, 409);

  const found = await Promise.all(links.map(async (link) => ({ link, post: await findPost(link) })));
  const problems: AddPostsResult["problems"] = [];
  let added = 0;
  for (const { link, post } of found) {
    if (!post) {
      problems.push({ link, reason: "This is not a link to one post on TikTok, Facebook, Instagram, YouTube or Threads." });
      continue;
    }
    const now = new Date();
    try {
      await posts.insertOne({
        ...post, campaignId: space.id, creatorId, addedBy: space.viewer.id, title: "", publishedAt: "", status: "pending", numbers: { ...NO_NUMBERS },
        fetchedAt: null, checkedAt: null, askedAt: now, nextAt: now, failures: 0, createdAt: now,
      });
      added += 1;
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      problems.push({ link, reason: "This post is already in the charts." });
    }
  }
  if (added) await logAction(space, "deliverable", `added ${added} published post${added === 1 ? "" : "s"} to the charts`, "charts");
  return { ok: true, value: { added, problems } };
}

/** Marks every post that was not checked in the last half hour as due. Returns how many. */
export async function askForFreshNumbers(space: Space): Promise<Result<{ asked: number }>> {
  if (!enabled()) return fail("Reading numbers is turned off on this server.", 409);
  const { posts } = await collections();
  const now = new Date();
  const due = await posts.updateMany(
    { campaignId: space.id, checkedAt: { $lt: new Date(now.getTime() - COOLDOWN) }, $expr: { $gte: ["$checkedAt", "$askedAt"] } },
    { $set: { nextAt: now, askedAt: now } },
  );
  if (!due.matchedCount) return fail("These numbers are fresh. You can update again 30 minutes after the last check.", 429);
  return { ok: true, value: { asked: due.matchedCount } };
}

export async function removePost(space: Space, postId: string): Promise<Result<null>> {
  const { posts, history } = await collections();
  const post = ObjectId.isValid(postId) ? await posts.findOne({ _id: new ObjectId(postId), campaignId: space.id }) : null;
  if (!post) return fail("We couldn't find this post.", 404);
  if (!(space.lead || post.creatorId === space.viewer.id || post.addedBy === space.viewer.id)) return fail("Only its creator or a Campaign Lead can remove this post.", 403);
  await posts.deleteOne({ _id: post._id });
  await history.deleteMany({ postId });
  await (await getDatabase()).collection("campaign_comments").deleteMany({ campaignId: space.id, postId });
  await logAction(space, "deliverable", `removed the ${post.platform} post “${post.title || post.url}” from the charts`, "charts");
  return { ok: true, value: null };
}
