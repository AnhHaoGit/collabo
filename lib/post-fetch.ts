import { SocialFetchError, USER_AGENT, count, isObject, jsonAfter, line, page, seconds, shareText, walk, type Json } from "@/lib/social-fetch";
import { parsePostLink, shortLink, type PostLink } from "@/lib/post-links";
import { NO_NUMBERS, type PostNumbers, type PostPlatform } from "@/lib/post-types";

/** Reads the numbers one public post shows to anyone who is not signed in. */

export type PostReading = { title: string; publishedAt: string; numbers: PostNumbers };

/** Follows a share link (vt.tiktok.com, fb.watch…) to the post. Only known platform addresses are asked. */
export async function findPost(link: string): Promise<PostLink | null> {
  let current = link;
  for (let step = 0; step < 5; step += 1) {
    const post = parsePostLink(current);
    if (post) return post;
    const address = shortLink(current);
    if (!address) return null;
    try {
      const response = await fetch(address, { redirect: "manual", headers: { "User-Agent": USER_AGENT, "Accept-Language": "en" }, signal: AbortSignal.timeout(10_000), cache: "no-store" });
      await response.body?.cancel();
      const next = response.headers.get("location");
      if (!next) return null;
      current = new URL(next, address).toString();
    } catch {
      return null;
    }
  }
  return null;
}

const ENTITIES: Record<string, string> = { amp: "&", quot: '"', lt: "<", gt: ">", apos: "'", nbsp: " " };

function plain(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|(\w+));/gi, (all, hex, dec, name) => {
      if (name) return ENTITIES[name.toLowerCase()] ?? all;
      const code = hex ? parseInt(hex, 16) : Number(dec);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    });
}

const meta = (html: string, name: string) => plain(html.match(new RegExp(`<meta property="og:${name}" content="([^"]*)"`))?.[1] ?? "");

async function tiktok(post: PostLink): Promise<PostReading> {
  const html = await page(`https://www.tiktok.com/@${post.handle}/video/${post.postId}`);
  const item = jsonAfter(html, '"itemStruct":');
  if (!isObject(item)) throw new SocialFetchError(/"statusCode":10(?:204|216|222|231)\b/.test(html) ? "not-found" : "unreadable");
  const stats = isObject(item.statsV2) ? item.statsV2 : isObject(item.stats) ? item.stats : {};
  return {
    title: line(item.desc),
    /* The first 32 bits of a TikTok id are its creation time. */
    publishedAt: seconds(Number(item.createTime) || Number(BigInt(post.postId) >> BigInt(32))),
    numbers: { views: count(stats.playCount), likes: count(stats.diggCount), comments: count(stats.commentCount), shares: count(stats.shareCount), saves: count(stats.collectCount) },
  };
}

const SHORTCODE = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** An Instagram code is the post's id in base 64, and the id starts with its creation time. */
function instagramDate(code: string): string {
  if (code.length > 12) return "";
  let id = BigInt(0);
  for (const char of code) id = id * BigInt(64) + BigInt(SHORTCODE.indexOf(char));
  const time = Number(id >> BigInt(23)) + 1_314_220_021_721;
  return time <= Date.now() ? new Date(time).toISOString() : "";
}

async function instagram(post: PostLink): Promise<PostReading> {
  const html = await page(`https://www.instagram.com/p/${post.postId}/embed/captioned/`);
  if (/"contextJSON":null/.test(html)) throw new SocialFetchError("not-found");
  const raw = html.match(/"contextJSON":("(?:[^"\\]|\\.)*")/)?.[1];
  let media: Json | null = null;
  try {
    walk(raw ? JSON.parse(JSON.parse(raw) as string) : null, (node) => {
      if (!media && isObject(node.edge_media_to_comment) && typeof node.shortcode === "string") media = node;
    });
  } catch {
    media = null;
  }
  const found = media as Json | null;
  if (found) {
    const total = (value: unknown) => (isObject(value) ? count(value.count) : null);
    const edges = isObject(found.edge_media_to_caption) ? found.edge_media_to_caption.edges : null;
    const node = Array.isArray(edges) && isObject(edges[0]) ? edges[0].node : null;
    return {
      title: isObject(node) ? line(node.text) : "",
      publishedAt: seconds(found.taken_at_timestamp) || instagramDate(post.postId),
      numbers: { ...NO_NUMBERS, views: count(found.video_view_count), likes: found.like_and_view_counts_disabled === true ? null : total(found.edge_liked_by), comments: total(found.edge_media_to_comment) },
    };
  }
  /* Some posts cannot be embedded. Their share text has rounded numbers: "21K likes, 44 comments - …". */
  const text = plain(shareText(await page(`https://www.instagram.com/p/${post.postId}/`)));
  const likes = count(text.match(/([\d.,]+\s*[KMB]?) likes?/i)?.[1]);
  const comments = count(text.match(/([\d.,]+\s*[KMB]?) comments?/i)?.[1]);
  if (likes === null && comments === null) throw new SocialFetchError("unreadable");
  return { title: line(text.match(/: "([\s\S]*)/)?.[1]), publishedAt: instagramDate(post.postId), numbers: { ...NO_NUMBERS, likes, comments } };
}

async function youtube(post: PostLink): Promise<PostReading> {
  const html = await page(`https://www.youtube.com/watch?v=${post.postId}&hl=en`);
  const player = jsonAfter(html, "var ytInitialPlayerResponse = ");
  const details = isObject(player) ? player.videoDetails : null;
  const state = isObject(player) && isObject(player.playabilityStatus) ? player.playabilityStatus.status : "";
  if (!isObject(details)) throw new SocialFetchError(state === "ERROR" || state === "LOGIN_REQUIRED" ? "not-found" : "unreadable");
  const micro = isObject(player) && isObject(player.microformat) ? player.microformat.playerMicroformatRenderer : null;
  let comments: number | null = null;
  walk(jsonAfter(html, "var ytInitialData = "), (node) => {
    /* The comments panel has its total right under its title. */
    const header = node.engagementPanelTitleHeaderRenderer;
    if (comments !== null || !isObject(header) || !JSON.stringify(header.title ?? "").includes('"Comments"')) return;
    const runs = isObject(header.contextualInfo) ? header.contextualInfo.runs : null;
    if (Array.isArray(runs) && isObject(runs[0])) comments = count(runs[0].text);
  });
  const published = isObject(micro) && typeof micro.publishDate === "string" ? Date.parse(micro.publishDate) : NaN;
  return {
    title: line(details.title),
    publishedAt: Number.isNaN(published) ? "" : new Date(published).toISOString(),
    numbers: { ...NO_NUMBERS, views: count(details.viewCount), likes: isObject(micro) ? count(micro.likeCount) : null, comments },
  };
}

async function facebook(post: PostLink): Promise<PostReading> {
  /* The embed only knows videos by their page address; any page name works. */
  const video = /\/(?:reel|videos)\/|\/watch\//.test(post.url);
  const target = video ? `https://www.facebook.com/${post.handle || "facebook"}/videos/${post.postId}/` : post.url;
  const html = await page(`https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(target)}&show_text=true&width=500`);
  const button = (name: string) => html.match(new RegExp(`title="${name}">(?:<i [^>]*></i>)*([^<]*)</div>`))?.[1];
  const [like, comment, share] = [button("Like"), button("Comment"), button("Share")];
  const open = await page(video ? `https://www.facebook.com/reel/${post.postId}` : post.url).catch(() => "");
  /* "1.9M views · 10K reactions | …" */
  const head = meta(open, "title");
  const views = video ? count(head.match(/([\d.,]+\s*[KMB]?) views?/i)?.[1]) : null;
  const likes = count(like);
  if (like === undefined && comment === undefined && views === null) throw new SocialFetchError("not-found");
  return {
    title: line(meta(open, "description")),
    publishedAt: seconds(Number(html.match(/data-utime="(\d+)"/)?.[1] ?? 0)),
    /* A button without a number means nobody has done it yet. Hidden likes look the same, so likes stay unknown. */
    numbers: { ...NO_NUMBERS, views, likes, comments: comment === undefined ? null : count(comment) ?? 0, shares: share === undefined ? null : count(share) ?? 0 },
  };
}

async function threads(post: PostLink): Promise<PostReading> {
  const address = `https://www.threads.com/@${post.handle}/post/${post.postId}`;
  const embed = await page(`${address}/embed`);
  /* Four icons in this order: like, reply, repost, share. No number means zero. */
  const icons = embed.split('class="ActionBarIcon"').slice(1);
  if (icons.length < 4) throw new SocialFetchError("not-found");
  const [likes, comments, reposts, sends] = icons.map((icon) => count(icon.match(/class="ActionBarCount">([^<]+)</)?.[1]) ?? 0);
  const open = await page(address).catch(() => "");
  const published = Date.parse(plain(embed.match(/class="Timestamp">([^<]+)</)?.[1] ?? "").replace("·", " "));
  return {
    title: line(meta(open, "description")),
    publishedAt: Number.isNaN(published) ? "" : new Date(published).toISOString(),
    numbers: { ...NO_NUMBERS, views: count(Number(open.match(/"view_counts":(\d+)/)?.[1] ?? NaN)), likes, comments, shares: reposts + sends },
  };
}

const READERS: Record<PostPlatform, (post: PostLink) => Promise<PostReading>> = { TikTok: tiktok, Facebook: facebook, Instagram: instagram, YouTube: youtube, Threads: threads };

export function readPost(post: PostLink): Promise<PostReading> {
  return READERS[post.platform](post);
}
