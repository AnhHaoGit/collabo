import type { PostPlatform } from "@/lib/post-types";

/**
 * Links to one post. The ids are pulled out of the link and the server builds
 * its own request from them, so a typed link is never fetched as it is.
 */

export type PostLink = { platform: PostPlatform; postId: string; handle: string; url: string; key: string };

/** Links made by a Share button. They only redirect to the real post. */
const SHORT_LINKS: [RegExp, RegExp][] = [
  [/^(vm|vt)\.tiktok\.com$/, /^\/[\w-]+\/?$/],
  [/^tiktok\.com$/, /^\/t\/[\w-]+\/?$/],
  [/^fb\.watch$/, /^\/[\w-]+\/?$/],
  [/^facebook\.com$/, /^\/share\/(?:[a-z]\/)?[\w-]+\/?$/],
  [/^instagram\.com$/, /^\/share\/(?:[a-z]+\/)?[\w-]+\/?$/],
  [/^threads\.(com|net)$/, /^\/t\/[\w-]+\/?$/],
];

function parseUrl(link: string): { url: URL; host: string; parts: string[] } | null {
  try {
    const url = new URL(/^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    const host = url.hostname.toLowerCase().replace(/^(www|m|web|mbasic|vi-vn)\./, "");
    return { url, host, parts: url.pathname.split("/").filter(Boolean).map(decodeURIComponent) };
  } catch {
    return null;
  }
}

/** The address to ask where a share link goes, or "" when the link is not one. */
export function shortLink(link: string): string {
  const parsed = parseUrl(link);
  if (!parsed || parsed.url.port) return "";
  const found = SHORT_LINKS.some(([host, path]) => host.test(parsed.host) && path.test(parsed.url.pathname));
  if (!found) return "";
  const host = /^(vm|vt)\.|^fb\.watch$/.test(parsed.host) ? parsed.host : `www.${parsed.host}`;
  return `https://${host}${parsed.url.pathname}`;
}

const NUMBER = /^\d{5,25}$/;
const CODE = /^[\w-]{5,40}$/;
const FB_POST = /^(?:\d{5,25}|pfbid\w{20,120})$/;
const FB_PAGE = /^[\w.-]{2,80}$/;

/** The post behind a link, or null when it is not a link to one post. */
export function parsePostLink(link: string): PostLink | null {
  const parsed = parseUrl(link);
  if (!parsed) return null;
  const { url, host, parts } = parsed;
  const make = (platform: PostPlatform, postId: string, clean: string, handle = ""): PostLink => ({ platform, postId, handle, url: clean, key: `${platform.toLowerCase()}:${postId}` });

  if (host === "tiktok.com") {
    const [user = "", kind, id = ""] = parts;
    if (!/^@[\w.]{0,32}$/.test(user) || (kind !== "video" && kind !== "photo") || !NUMBER.test(id)) return null;
    return make("TikTok", id, `https://www.tiktok.com/${user}/${kind}/${id}`, user.slice(1));
  }

  if (host === "instagram.com") {
    const at = parts.findIndex((part) => ["p", "reel", "reels", "tv"].includes(part));
    const code = parts[at + 1] ?? "";
    if (at < 0 || at > 1 || !CODE.test(code)) return null;
    return make("Instagram", code, `https://www.instagram.com/${parts[at] === "p" ? "p" : "reel"}/${code}/`);
  }

  if (host === "youtube.com" || host === "youtu.be") {
    const id = host === "youtu.be" ? parts[0] : parts[0] === "watch" ? url.searchParams.get("v") : ["shorts", "live", "embed"].includes(parts[0]) ? parts[1] : "";
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    return make("YouTube", id, parts[0] === "shorts" ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`);
  }

  if (host === "threads.com" || host === "threads.net") {
    const [user = "", kind, code = ""] = parts;
    if (!/^@[\w.]{1,30}$/.test(user) || kind !== "post" || !CODE.test(code)) return null;
    return make("Threads", code, `https://www.threads.com/${user}/post/${code}`, user.slice(1));
  }

  if (host === "facebook.com" || host === "fb.com") {
    const param = (name: string) => url.searchParams.get(name) ?? "";
    const [first = "", second = ""] = parts;
    const last = parts[parts.length - 1] ?? "";
    const base = "https://www.facebook.com";
    if (first === "reel" && NUMBER.test(second)) return make("Facebook", second, `${base}/reel/${second}`);
    if (first === "watch") return NUMBER.test(param("v")) ? make("Facebook", param("v"), `${base}/watch/?v=${param("v")}`) : null;
    if (first === "permalink.php" || first === "story.php") {
      const [post, page] = [param("story_fbid"), param("id")];
      return FB_POST.test(post) && NUMBER.test(page) ? make("Facebook", post, `${base}/permalink.php?story_fbid=${post}&id=${page}`, page) : null;
    }
    if (first === "photo" || first === "photo.php") return NUMBER.test(param("fbid")) ? make("Facebook", param("fbid"), `${base}/photo/?fbid=${param("fbid")}`) : null;
    if (first === "groups" && FB_PAGE.test(second) && ["posts", "permalink"].includes(parts[2]) && FB_POST.test(parts[3] ?? "")) return make("Facebook", parts[3], `${base}/groups/${second}/posts/${parts[3]}/`, second);
    if (FB_PAGE.test(first) && ["posts", "videos", "photos"].includes(second) && parts.length > 2 && FB_POST.test(last)) return make("Facebook", last, `${base}/${first}/${second}/${last}/`, first);
  }
  return null;
}
