"use client";

import { useId } from "react";
import { ArrowUpRightIcon, GlobeIcon, LinkIcon } from "@/components/icons";
import { BRAND_LOGOS } from "@/components/platform-logos";

/** Brand colour per platform, used for accents around the logo. */
export const PLATFORM_COLOR: Record<string, string> = {
  Instagram: "#E1306C",
  YouTube: "#FF0000",
  TikTok: "#111111",
  "TikTok Shop": "#111111",
  Facebook: "#1877F2",
  Threads: "#111111",
  LinkedIn: "#0A66C2",
  X: "#111111",
  Zalo: "#0068FF",
  Website: "#6B7F6E",
  Shopee: "#EE4D2D",
  Lazada: "#0F146D",
  Amazon: "#FF9900",
  Tiki: "#1A94FF",
  Other: "#6B7F6E",
};

/** Text marks for stores no icon library carries a logo for. */
const WORDMARK: Record<string, string> = {
  Lazada: "Laz",
  Tiki: "tiki",
};

/**
 * The platform's real logo on a white tile. TikTok Shop uses the TikTok mark;
 * Website and Other get a neutral line icon.
 */
export function PlatformIcon({
  platform,
  className = "h-8 w-8",
}: {
  platform: string;
  className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const logo = BRAND_LOGOS[platform === "TikTok Shop" ? "TikTok" : platform];
  const color = PLATFORM_COLOR[platform] ?? "#6B7F6E";
  const tile = `relative grid shrink-0 place-items-center rounded-[11px] bg-[#ffffff] shadow-[0_1px_2px_rgba(35,43,37,0.08)] ring-1 ring-black/[0.06] ${className}`;

  if (logo) {
    return (
      <span aria-hidden="true" className={tile}>
        <svg
          viewBox={logo.viewBox}
          className="h-[58%] w-[58%]"
          dangerouslySetInnerHTML={{
            __html: logo.body.replaceAll("__ID__", `pl-${uid}`),
          }}
        />
        {platform === "TikTok Shop" ? (
          <span className="absolute -bottom-1 -right-1 rounded-full bg-[#FE2C55] px-1 text-[7px] font-bold leading-[12px] text-[#ffffff] ring-2 ring-[#ffffff]">
            SHOP
          </span>
        ) : null}
      </span>
    );
  }

  if (WORDMARK[platform]) {
    return (
      <span
        aria-hidden="true"
        className={`grid shrink-0 place-items-center rounded-[11px] text-[10px] font-bold tracking-tight text-[#ffffff] ${className}`}
        style={{ backgroundColor: color }}
      >
        {WORDMARK[platform]}
      </span>
    );
  }

  const Icon = platform === "Website" ? GlobeIcon : LinkIcon;

  return (
    <span aria-hidden="true" className={`${tile} text-sage-dark`}>
      <Icon className="h-[52%] w-[52%]" />
    </span>
  );
}

/** "@handle" from a profile URL, or the bare host and path when there is none. */
export function linkHandle(url: string) {
  try {
    const parsed = new URL(url);
    const segment = parsed.pathname.split("/").filter(Boolean).pop() ?? "";

    if (segment.startsWith("@")) {
      return segment;
    }

    const host = parsed.hostname.replace(/^www\./, "");
    const path = parsed.pathname.replace(/\/$/, "");
    const segments = path.split("/").filter(Boolean);

    if (
      segments.length === 1 &&
      /^(instagram|tiktok|threads|x|twitter|facebook|youtube)\.(com|net)$/.test(host)
    ) {
      return `@${segments[0]}`;
    }

    return `${host}${path}`;
  } catch {
    return url.replace(/^https?:\/\//, "");
  }
}

/** One social or store link: real logo, platform name, handle and an open arrow. */
export function PlatformLink({
  platform,
  url,
  children,
}: {
  platform: string;
  url: string;
  /** Extra content under the link row, such as follower stats. */
  children?: React.ReactNode;
}) {
  const color = PLATFORM_COLOR[platform] ?? "#6B7F6E";

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="group block rounded-2xl border border-line bg-white p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-lift"
      style={{ "--brand": `${color}66` } as React.CSSProperties}
    >
      <span className="flex items-center gap-3">
        <PlatformIcon platform={platform} className="h-10 w-10" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-semibold leading-tight text-ink">
            {platform}
          </span>
          <span className="mt-0.5 block truncate text-[12px] text-ink-faint">
            {linkHandle(url)}
          </span>
        </span>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cream text-ink-faint ring-1 ring-line transition-colors group-hover:bg-sage group-hover:text-white group-hover:ring-sage">
          <ArrowUpRightIcon className="h-3.5 w-3.5" />
        </span>
      </span>
      {children}
    </a>
  );
}
