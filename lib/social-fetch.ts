import type { SocialAccount } from "@/lib/social-links";
import type { SocialPost, SocialStatus } from "@/lib/social-types";

/**
 * Reads the numbers a platform shows to anyone who is not signed in. One plain
 * request per page: no sign-in, no disguise and no way around a CAPTCHA. When a
 * platform says no, the account is marked "blocked" and tried again later.
 */

export type SocialReading = {
  followers: number | null;
  totalLikes: number | null;
  postCount: number | null;
  posts: SocialPost[];
};

export class SocialFetchError extends Error {
  status: Exclude<SocialStatus, "ok" | "pending">;

  constructor(status: Exclude<SocialStatus, "ok" | "pending">) {
    super(status);
    this.status = status;
  }
}

export const USER_AGENT = "Mozilla/5.0 (compatible; ProfileStatsBot/1.0)";
const TIMEOUT_MS = 15_000;
const MAX_BYTES = 8_000_000;
const MAX_POSTS = 30;

export type Json = Record<string, unknown>;
export const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);

export async function page(url: string): Promise<string> {
  let response: Response;
  let body = "";
  try {
    response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, "Accept-Language": "en", Accept: "text/html" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (response.ok && response.body) {
      const decoder = new TextDecoder();
      let size = 0;
      for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
        size += chunk.byteLength;
        if (size > MAX_BYTES) throw new SocialFetchError("unreadable");
        body += decoder.decode(chunk, { stream: true });
      }
      body += decoder.decode();
    }
  } catch (error) {
    if (error instanceof SocialFetchError) throw error;
    throw new SocialFetchError("unreadable");
  }
  /* TikTok answers 400 for names that do not exist. */
  if (response.status === 400 || response.status === 404 || response.status === 410) throw new SocialFetchError("not-found");
  if (response.status === 401 || response.status === 403 || response.status === 429) throw new SocialFetchError("blocked");
  if (!response.ok) throw new SocialFetchError("unreadable");
  return body;
}

/** The JSON object or array that starts right after `marker`. */
export function jsonAfter(text: string, marker: string): unknown {
  const at = text.indexOf(marker);
  if (at < 0) return null;
  const start = at + marker.length;
  if (text[start] !== "{" && text[start] !== "[") return null;
  let depth = 0;
  let quoted = false;
  for (let i = start; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === "\\") i += 1;
      else if (char === '"') quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === "{" || char === "[") depth += 1;
    else if (char === "}" || char === "]") {
      depth -= 1;
      if (!depth) {
        try {
          return JSON.parse(text.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

/** Calls `visit` on every object inside a value. */
export function walk(value: unknown, visit: (node: Json) => void) {
  if (Array.isArray(value)) for (const item of value) walk(item, visit);
  else if (isObject(value)) {
    visit(value);
    for (const item of Object.values(value)) walk(item, visit);
  }
}

export function count(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
  if (typeof value !== "string") return null;
  const match = value.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(thousand|[KMB])?/i);
  if (!match) return null;
  const unit = { T: 1e3, K: 1e3, M: 1e6, B: 1e9 }[(match[2] ?? "").charAt(0).toUpperCase()] ?? 1;
  return Math.round(Number(match[1]) * unit);
}

export const line = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, 140) : "");
export const seconds = (value: unknown) => (typeof value === "number" && value > 0 ? new Date(value * 1000).toISOString() : "");

/** "38.0M Followers • 1.6K Threads" from the page's share description. */
export function shareText(html: string): string {
  return html.match(/<meta property="og:description" content="([^"]*)"/)?.[1] ?? "";
}

async function tiktok(handle: string): Promise<SocialReading> {
  const html = await page(`https://www.tiktok.com/embed/@${encodeURIComponent(handle)}`);
  const user = jsonAfter(html, '"userInfo":');
  if (!isObject(user) || typeof user.followerCount !== "number") throw new SocialFetchError("unreadable");
  const videos = jsonAfter(html, '"videoList":');
  const posts = (Array.isArray(videos) ? videos : []).filter(isObject).flatMap((video): SocialPost[] => {
    const id = typeof video.id === "string" && /^\d+$/.test(video.id) ? video.id : "";
    if (!id || video.privateItem === true) return [];
    return [{
      id,
      title: line(video.desc),
      url: `https://www.tiktok.com/@${handle}/video/${id}`,
      /* The first 32 bits of a TikTok id are its creation time. */
      publishedAt: seconds(Number(BigInt(id) >> BigInt(32))),
      views: count(video.playCount),
      likes: null,
      comments: null,
      shares: null,
    }];
  });
  return { followers: count(user.followerCount), totalLikes: count(user.heartCount), postCount: null, posts };
}

async function instagram(handle: string): Promise<SocialReading> {
  const html = await page(`https://www.instagram.com/${encodeURIComponent(handle)}/embed/`);
  if (/"contextJSON":null/.test(html)) throw new SocialFetchError("not-found");
  const raw = html.match(/"contextJSON":("(?:[^"\\]|\\.)*")/)?.[1];
  let context: unknown;
  try {
    context = raw ? (JSON.parse(JSON.parse(raw) as string) as Json).context : null;
  } catch {
    context = null;
  }
  if (!isObject(context)) throw new SocialFetchError("unreadable");
  const media = Array.isArray(context.graphql_media) ? context.graphql_media : [];
  const posts = media.filter(isObject).flatMap((entry): SocialPost[] => {
    const item = isObject(entry.shortcode_media) ? entry.shortcode_media : entry;
    if (typeof item.shortcode !== "string") return [];
    const total = (value: unknown) => (isObject(value) ? count(value.count) : null);
    const edges = isObject(item.edge_media_to_caption) ? item.edge_media_to_caption.edges : null;
    const node = Array.isArray(edges) && isObject(edges[0]) ? edges[0].node : null;
    return [{
      id: item.shortcode,
      title: isObject(node) ? line(node.text) : "",
      url: `https://www.instagram.com/p/${encodeURIComponent(item.shortcode)}/`,
      publishedAt: seconds(item.taken_at_timestamp),
      views: null,
      likes: item.like_and_view_counts_disabled === true ? null : total(item.edge_liked_by),
      comments: total(item.edge_media_to_comment),
      shares: null,
    }];
  });
  return { followers: count(context.followers_count), totalLikes: null, postCount: count(context.posts_count), posts };
}

const AGE_DAYS: [RegExp, number][] = [
  [/^(\d+)\s*(?:seconds?|sec|s|minutes?|min|m) ago/i, 0],
  [/^(\d+)\s*(?:hours?|hr|h) ago/i, 1 / 24],
  [/^(\d+)\s*(?:days?|d) ago/i, 1],
  [/^(\d+)\s*(?:weeks?|wk|w) ago/i, 7],
  [/^(\d+)\s*(?:months?|mo) ago/i, 30.4],
  [/^(\d+)\s*(?:years?|yr|y) ago/i, 365],
];

/** YouTube only shows "3 days ago", so the date is an estimate. */
function dateFromAge(text: string): string {
  const label = text.replace(/^(streamed|premiered)\s+/i, "");
  for (const [pattern, days] of AGE_DAYS) {
    const match = label.match(pattern);
    if (match) return new Date(Date.now() - Number(match[1]) * days * 86_400_000).toISOString();
  }
  return "";
}

function youtubePosts(data: unknown): SocialPost[] {
  const posts = new Map<string, SocialPost>();
  walk(data, (node) => {
    const video = node.lockupViewModel;
    if (isObject(video) && typeof video.contentId === "string" && video.contentType === "LOCKUP_CONTENT_TYPE_VIDEO") {
      let title = "";
      let views: number | null = null;
      let publishedAt = "";
      const meta = isObject(video.metadata) ? video.metadata.lockupMetadataViewModel : null;
      if (isObject(meta) && isObject(meta.title)) title = line(meta.title.content);
      walk(meta, (part) => {
        if (!isObject(part.text) || typeof part.text.content !== "string") return;
        const label = typeof part.accessibilityLabel === "string" ? part.accessibilityLabel : "";
        if (/\bviews?\b/i.test(`${part.text.content} ${label}`)) views ??= count(part.text.content);
        else publishedAt ||= dateFromAge(part.text.content);
      });
      posts.set(video.contentId, { id: video.contentId, title, url: `https://www.youtube.com/watch?v=${encodeURIComponent(video.contentId)}`, publishedAt, views, likes: null, comments: null, shares: null });
    }

    const short = node.shortsLockupViewModel;
    if (isObject(short) && typeof short.entityId === "string" && isObject(short.overlayMetadata)) {
      const id = short.entityId.replace("shorts-shelf-item-", "");
      const primary = short.overlayMetadata.primaryText;
      const found: string[] = [];
      walk(short.overlayMetadata, (part) => {
        if (typeof part.content === "string" && /\bviews?$/i.test(part.content)) found.push(part.content);
      });
      posts.set(id, { id, title: isObject(primary) ? line(primary.content) : "", url: `https://www.youtube.com/shorts/${encodeURIComponent(id)}`, publishedAt: "", views: count(found[0]), likes: null, comments: null, shares: null });
    }
  });
  return [...posts.values()];
}

async function youtube(handle: string): Promise<SocialReading> {
  const base = `https://www.youtube.com/${handle.split("/").map(encodeURIComponent).join("/").replace("%40", "@")}`;
  const read = async (tab: string) => jsonAfter(await page(`${base}/${tab}?hl=en`), "var ytInitialData = ");
  const data = await read("videos");
  if (!isObject(data)) throw new SocialFetchError("unreadable");
  /* The header writes these as "46.9M subscribers" or "46.9 million subscribers". */
  const header = JSON.stringify(data.header ?? "");
  const total = (noun: string) => count(header.match(new RegExp(`([\\d.,]+\\s*(?:[KMB]|thousand|million|billion)?) ${noun}`, "i"))?.[1]);
  const followers = total("subscribers?");
  const postCount = total("videos?\\b");
  let posts = youtubePosts(data.contents);
  /* Channels that only post Shorts have an empty Videos tab. */
  if (posts.length < 3) {
    const shorts = await read("shorts").catch(() => null);
    if (isObject(shorts)) posts = [...posts, ...youtubePosts(shorts.contents)];
  }
  if (followers === null && !posts.length) throw new SocialFetchError("unreadable");
  return { followers, totalLikes: null, postCount, posts };
}

async function facebook(handle: string): Promise<SocialReading> {
  const target = /^\d+$/.test(handle) ? `https://www.facebook.com/profile.php?id=${handle}` : `https://www.facebook.com/${encodeURIComponent(handle)}`;
  const plugin = await page(`https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(target)}&tabs=timeline&width=500`);
  const rounded = plugin.match(/"followerCountFormatted":"([^"]+)"/)?.[1];
  /* The page itself has the exact number; the widget rounds it. */
  const exact = shareText(await page(target).catch(() => "")).match(/([\d.,]+\s*[KMB]?) followers/i)?.[1];
  const followers = count(exact) ?? count(rounded);
  if (followers === null) throw new SocialFetchError("not-found");
  const timeline = jsonAfter(plugin, '"timelinePosts":');
  const posts = (Array.isArray(timeline) ? timeline : []).filter(isObject).flatMap((post): SocialPost[] => {
    if (typeof post.createdTime !== "number") return [];
    return [{
      id: String(post.createdTime),
      title: line(post.message),
      url: target,
      publishedAt: seconds(post.createdTime),
      views: null,
      likes: count(post.reactionCount),
      comments: count(post.commentCount),
      shares: count(post.shareCount),
    }];
  });
  return { followers, totalLikes: null, postCount: null, posts };
}

async function threads(handle: string): Promise<SocialReading> {
  const text = shareText(await page(`https://www.threads.com/@${encodeURIComponent(handle)}`));
  const followers = count(text.match(/([\d.,]+\s*[KMB]?) Followers?/i)?.[1]);
  if (followers === null) throw new SocialFetchError("not-found");
  return { followers, totalLikes: null, postCount: count(text.match(/([\d.,]+\s*[KMB]?) Threads?\b/i)?.[1]), posts: [] };
}

const READERS: Record<string, (handle: string) => Promise<SocialReading>> = { TikTok: tiktok, Instagram: instagram, YouTube: youtube, Facebook: facebook, Threads: threads };

export async function readSocialAccount(account: Pick<SocialAccount, "platform" | "handle">): Promise<SocialReading> {
  const reader = READERS[account.platform];
  if (!reader) throw new SocialFetchError("unreadable");
  const reading = await reader(account.handle);
  const posts = reading.posts.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, MAX_POSTS);
  return { ...reading, posts };
}
