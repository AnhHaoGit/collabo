const PALETTE: Record<string, string> = {
  Instagram: "#E1306C",
  YouTube: "#FF0000",
  TikTok: "#111111",
  Facebook: "#1877F2",
  Threads: "#111111",
  LinkedIn: "#0A66C2",
  X: "#111111",
  Zalo: "#0068FF",
  Website: "#6B7F6E",
  "TikTok Shop": "#111111",
  Shopee: "#EE4D2D",
  Lazada: "#0F146D",
  Amazon: "#FF9900",
  Tiki: "#1A94FF",
  Other: "#6B7F6E",
};

const GLYPH: Record<string, string> = {
  Instagram: "IG",
  YouTube: "▶",
  TikTok: "♪",
  Facebook: "f",
  Threads: "@",
  LinkedIn: "in",
  X: "X",
  Zalo: "Za",
  Website: "www",
  "TikTok Shop": "TS",
  Shopee: "S",
  Lazada: "L",
  Amazon: "a",
  Tiki: "T",
  Other: "•",
};

/** A small brand badge so social pages and shops are easy to scan. */
export function PlatformIcon({
  platform,
  className = "h-8 w-8",
}: {
  platform: string;
  className?: string;
}) {
  const color = PALETTE[platform] ?? "#6B7F6E";
  const glyph = GLYPH[platform] ?? platform.slice(0, 2).toUpperCase();

  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-[10px] text-white ${className}`}
      style={{ backgroundColor: color }}
    >
      <span
        className={`font-semibold leading-none ${
          glyph.length > 2 ? "text-[8px]" : glyph.length > 1 ? "text-[9px]" : "text-[11px]"
        }`}
      >
        {glyph}
      </span>
    </span>
  );
}
