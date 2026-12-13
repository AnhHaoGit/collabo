import { createHash } from "node:crypto";
import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { isAiConfigured } from "@/lib/ai-search";
import { sortComments, summarizeComments } from "@/lib/comment-ai";
import { COMMENT_KINDS, COMMENT_LIMITS, cleanComment, type CommentKind, type CommentsView } from "@/lib/comment-types";
import { campaignIsPro, needsPro } from "@/lib/db/plans";
import { logAction, type Result, type Space } from "@/lib/db/workspace";

type CommentDocument = { _id?: ObjectId; campaignId: string; postId: string; creatorId: string; mark: string; text: string; kind: CommentKind; addedBy: string; createdAt: Date };
type SummaryDocument = { campaignId: string; /** "" covers every creator. */ creatorId: string; text: string; tips: string[]; at: Date };
type PostRow = { creatorId: string; platform: string; postId: string };

let indexes: Promise<void> | undefined;

async function collections(): Promise<{ comments: Collection<CommentDocument>; summaries: Collection<SummaryDocument>; posts: Collection<PostRow & { campaignId: string }> }> {
  const db = await getDatabase();
  const comments = db.collection<CommentDocument>("campaign_comments");
  const summaries = db.collection<SummaryDocument>("campaign_comment_summaries");
  indexes ??= (async () => {
    await comments.createIndex({ campaignId: 1, postId: 1, mark: 1 }, { unique: true });
    await summaries.createIndex({ campaignId: 1, creatorId: 1 }, { unique: true });
  })().catch((error) => {
    indexes = undefined;
    throw error;
  });
  await indexes;
  return { comments, summaries, posts: db.collection("campaign_posts") };
}

const fail = (error: string, status = 422) => ({ ok: false as const, error, status });
const youtubeKey = () => process.env.YOUTUBE_API_KEY?.trim() ?? "";
/** Creators only work with their own posts. */
const scopeOf = (space: Space) => (space.me.origin === "kol" ? { creatorId: space.viewer.id } : {});

export async function commentsOf(space: Space): Promise<CommentsView> {
  if (!(await campaignIsPro(space.campaign))) return { pro: false, ready: isAiConfigured(), readable: [], comments: [], summary: null };
  const { comments, summaries, posts } = await collections();
  const scope = { campaignId: space.id, ...scopeOf(space) };
  const [rows, summary, youtube] = await Promise.all([
    comments.find(scope).sort({ _id: -1 }).limit(COMMENT_LIMITS.perCampaign).toArray(),
    summaries.findOne({ campaignId: space.id, creatorId: scopeOf(space).creatorId ?? "" }),
    youtubeKey() ? posts.find({ ...scope, platform: "YouTube" }, { projection: { _id: 1 } }).toArray() : [],
  ]);
  return {
    pro: true,
    ready: isAiConfigured(),
    readable: youtube.map((post) => String(post._id)),
    comments: rows.map(({ _id, postId, text, kind }) => ({ id: String(_id), postId, text, kind })),
    summary: summary && rows.length ? { text: summary.text, tips: summary.tips, at: summary.at.toISOString() } : null,
  };
}

/** YouTube's official API. It gives public comments to anyone with a key. */
async function readYouTube(videoId: string): Promise<string[] | null> {
  const found: string[] = [];
  let next = "";
  for (let page = 0; page < 3; page += 1) {
    const url = new URL("https://www.googleapis.com/youtube/v3/commentThreads");
    for (const [name, value] of Object.entries({ part: "snippet", videoId, maxResults: "100", order: "relevance", textFormat: "plainText", ...(next ? { pageToken: next } : {}) })) url.searchParams.set(name, value);
    const response = await fetch(url, { headers: { "x-goog-api-key": youtubeKey() }, signal: AbortSignal.timeout(15_000), cache: "no-store" }).catch(() => null);
    if (!response?.ok) return found.length ? found : null;
    const body = (await response.json()) as { nextPageToken?: string; items?: { snippet?: { topLevelComment?: { snippet?: { textDisplay?: string } } } }[] };
    for (const item of body.items ?? []) found.push(item.snippet?.topLevelComment?.snippet?.textDisplay ?? "");
    next = body.nextPageToken ?? "";
    if (!next) break;
  }
  return found;
}

/** { postId, text } with one comment per line, or { postId, read: true }. */
export async function addComments(space: Space, input: Record<string, unknown>): Promise<Result<{ added: number; repeated: number; unsorted: number }>> {
  if (!isAiConfigured()) return fail("The AI is not set up on this server yet.", 503);
  if (!(await campaignIsPro(space.campaign))) return needsPro("Sorting comments with AI");
  const { comments, posts } = await collections();
  const postId = typeof input.postId === "string" && ObjectId.isValid(input.postId) ? input.postId : "";
  const post = postId ? await posts.findOne({ _id: new ObjectId(postId), campaignId: space.id, ...scopeOf(space) }) : null;
  if (!post) return fail("Pick one of the posts in the charts.", 404);

  let raw: string[];
  if (input.read === true) {
    if (post.platform !== "YouTube" || !youtubeKey()) return fail("Comments of this post can't be read by themselves. Paste them instead.");
    const found = await readYouTube(post.postId);
    if (!found) return fail("YouTube did not give the comments. They may be turned off for this video.", 502);
    raw = found;
  } else raw = typeof input.text === "string" ? input.text.slice(0, 400_000).split(/\r?\n/) : [];

  const unique = new Map<string, string>();
  for (const line of raw) {
    const text = cleanComment(line);
    if (/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(text)) unique.set(createHash("sha1").update(text.toLowerCase()).digest("base64url"), text);
  }
  if (!unique.size) return fail(input.read === true ? "This video has no comments yet." : "Paste at least one comment.");
  const known = new Set((await comments.find({ campaignId: space.id, postId, mark: { $in: [...unique.keys()] } }, { projection: { mark: 1 } }).toArray()).map((row) => row.mark));
  const fresh = [...unique].filter(([mark]) => !known.has(mark));
  if (!fresh.length) return { ok: true, value: { added: 0, repeated: known.size, unsorted: 0 } };
  if (fresh.length > COMMENT_LIMITS.perRequest) return fail(`Add up to ${COMMENT_LIMITS.perRequest} comments at a time.`, 413);
  const [total, today] = await Promise.all([comments.countDocuments({ campaignId: space.id }), comments.countDocuments({ campaignId: space.id, createdAt: { $gt: new Date(Date.now() - 86_400_000) } })]);
  if (total + fresh.length > COMMENT_LIMITS.perCampaign) return fail(`A campaign can hold up to ${COMMENT_LIMITS.perCampaign.toLocaleString("en")} comments.`, 409);
  if (today + fresh.length > COMMENT_LIMITS.perDay) return fail(`The AI reads up to ${COMMENT_LIMITS.perDay.toLocaleString("en")} comments a day for one campaign. Try again tomorrow.`, 429);

  const kinds = await sortComments(fresh.map(([, text]) => text));
  const now = new Date();
  const docs = fresh.flatMap(([mark, text], index): CommentDocument[] => {
    const kind = kinds[index];
    return kind ? [{ campaignId: space.id, postId, creatorId: post.creatorId, mark, text, kind, addedBy: space.viewer.id, createdAt: now }] : [];
  });
  if (!docs.length) return fail("The AI did not answer. Try again in a minute.", 503);
  /* Two people may paste the same comments at once. The second copy is dropped. */
  await comments.insertMany(docs, { ordered: false }).catch((error) => {
    if ((error as { code?: number }).code !== 11000) throw error;
  });
  await Promise.all([refreshSummary(space.id, ""), refreshSummary(space.id, post.creatorId)]);
  await logAction(space, "deliverable", `had AI read ${docs.length} comment${docs.length === 1 ? "" : "s"}`, "charts");
  return { ok: true, value: { added: docs.length, repeated: known.size, unsorted: fresh.length - docs.length } };
}

/** From up to 40 of the newest comments of each kind, so the rare kinds are heard too. */
async function refreshSummary(campaignId: string, creatorId: string): Promise<void> {
  const { comments, summaries } = await collections();
  const scope = { campaignId, ...(creatorId ? { creatorId } : {}) };
  const samples = (await Promise.all(COMMENT_KINDS.filter((kind) => kind !== "other").map((kind) => comments.find({ ...scope, kind }).sort({ _id: -1 }).limit(40).toArray()))).flat();
  if (samples.length < 3) {
    await summaries.deleteOne({ campaignId, creatorId });
    return;
  }
  const summary = await summarizeComments(samples);
  if (summary) await summaries.updateOne({ campaignId, creatorId }, { $set: { ...summary, at: new Date() } }, { upsert: true });
}

/** Moves a comment the AI put in the wrong place. */
export async function changeComment(space: Space, id: string, input: Record<string, unknown>): Promise<Result<null>> {
  const kind = COMMENT_KINDS.find((item) => item === input.kind);
  if (!kind) return fail("Pick where this comment belongs.");
  const saved = ObjectId.isValid(id) ? await (await collections()).comments.updateOne({ _id: new ObjectId(id), campaignId: space.id, ...scopeOf(space) }, { $set: { kind } }) : null;
  return saved?.matchedCount ? { ok: true, value: null } : fail("We couldn't find this comment.", 404);
}

export async function removeComment(space: Space, id: string): Promise<Result<null>> {
  const removed = ObjectId.isValid(id) ? await (await collections()).comments.deleteOne({ _id: new ObjectId(id), campaignId: space.id, ...scopeOf(space) }) : null;
  return removed?.deletedCount ? { ok: true, value: null } : fail("We couldn't find this comment.", 404);
}
