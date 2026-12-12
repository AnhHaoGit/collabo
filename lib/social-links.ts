/**
 * Social profile links. Creators only type a platform and a link; everything
 * else is read from the account itself. The handle is pulled out here and the
 * server builds its own request from it, so a typed link is never fetched.
 */

export type SocialAccount = { platform: string; handle: string; key: string };

const HOSTS: Record<string, readonly string[]> = {
  TikTok: ["tiktok.com"],
  Instagram: ["instagram.com"],
  YouTube: ["youtube.com"],
  Facebook: ["facebook.com", "fb.com"],
  Threads: ["threads.net", "threads.com"],
};

export const LINK_EXAMPLE: Record<string, string> = {
  TikTok: "https://www.tiktok.com/@yourname",
  Instagram: "https://www.instagram.com/yourname",
  YouTube: "https://www.youtube.com/@yourname",
  Facebook: "https://www.facebook.com/yourpage",
  Threads: "https://www.threads.com/@yourname",
};

const NOT_PROFILES = new Set([
  "p", "reel", "reels", "explore", "stories", "tv", "accounts", "share", "groups", "watch", "events",
  "marketplace", "pages", "photo", "photos", "videos", "story.php", "permalink.php", "login", "hashtag", "gaming",
]);

/** The account behind a profile link, or null when the link is not a profile on that platform. */
export function parseSocialLink(platform: string, link: string): SocialAccount | null {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase().replace(/^(www|m|web|vi-vn)\./, "");
  if (!HOSTS[platform]?.includes(host)) return null;

  let parts: string[];
  try {
    parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return null;
  }
  const first = parts[0] ?? "";
  let handle = "";

  if (platform === "TikTok") {
    handle = /^@[\w.]{2,32}$/.test(first) ? first.slice(1) : "";
  } else if (platform === "Threads") {
    handle = /^@[\w.]{1,30}$/.test(first) ? first.slice(1) : "";
  } else if (platform === "Instagram") {
    handle = parts.length === 1 && /^[\w.]{1,30}$/.test(first) && !NOT_PROFILES.has(first.toLowerCase()) ? first : "";
  } else if (platform === "YouTube") {
    if (/^@[\p{L}\p{N}\p{M}._·-]{1,60}$/u.test(first)) handle = first;
    else if (first === "channel" && /^UC[\w-]{20,24}$/.test(parts[1] ?? "")) handle = `channel/${parts[1]}`;
    else if ((first === "c" || first === "user") && /^[\p{L}\p{N}\p{M}._-]{1,60}$/u.test(parts[1] ?? "")) handle = `${first}/${parts[1]}`;
  } else if (platform === "Facebook") {
    const id = url.searchParams.get("id") ?? "";
    if (first === "profile.php") handle = /^\d{5,20}$/.test(id) ? id : "";
    else if (first === "people") handle = /^\d{5,20}$/.test(parts[2] ?? "") ? parts[2] : "";
    else handle = parts.length === 1 && /^[\w.-]{2,80}$/.test(first) && !NOT_PROFILES.has(first.toLowerCase()) ? first : "";
  }

  if (!handle) return null;
  /* Channel ids are case-sensitive; names are not. */
  const id = handle.startsWith("channel/") ? handle : handle.toLowerCase();
  return { platform, handle, key: `${platform.toLowerCase()}:${id}` };
}

/** The video id of a YouTube link, or "" for anything else. */
export function youtubeId(link: string): string {
  return link.match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})(?![\w-])/i)?.[1] ?? "";
}
