"use client";

import { Fragment, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { EmojiStyle, Theme, type EmojiClickData } from "emoji-picker-react";
import { usePreferences } from "@/components/preferences";

const Picker = dynamic(() => import("emoji-picker-react"), {
  ssr: false,
  loading: () => <div className="grid h-[380px] w-[320px] place-items-center text-[12px] text-ink-faint">Loading emoji…</div>,
});

const APPLE_CDN = "https://cdn.jsdelivr.net/npm/emoji-datasource-apple/img/apple/64";

/** Hex code points joined by "-", the file name the Apple emoji set uses. */
function unified(emoji: string, keepVariation: boolean): string {
  return [...emoji]
    .map((char) => char.codePointAt(0)?.toString(16) ?? "")
    .filter((code) => keepVariation || code !== "fe0f")
    .join("-");
}

/** One Apple emoji image; falls back to the system emoji if the image is missing. */
export function AppleEmoji({ emoji, className = "apple-emoji" }: { emoji: string; className?: string }) {
  const [step, setStep] = useState(0);
  if (step > 1) return <span className={className.replace("apple-emoji", "")}>{emoji}</span>;
  const src = `${APPLE_CDN}/${unified(emoji, step === 0)}.png`;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={emoji} draggable={false} className={className} loading="lazy" onError={() => setStep((value) => value + 1)} />
  );
}

const EMOJI_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

function splitGraphemes(text: string): string[] {
  return segmenter ? Array.from(segmenter.segment(text), (part) => part.segment) : [...text];
}

/** True when a message is only 1–3 emoji, to show them large. */
export function isEmojiOnly(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 24) return false;
  const parts = splitGraphemes(trimmed).filter((part) => part.trim());
  return parts.length > 0 && parts.length <= 3 && parts.every((part) => EMOJI_RE.test(part));
}

function emojify(text: string, keyBase: string, big: boolean): ReactNode[] {
  if (!EMOJI_RE.test(text)) return [text];
  const out: ReactNode[] = [];
  let buffer = "";
  splitGraphemes(text).forEach((part, index) => {
    if (EMOJI_RE.test(part)) {
      if (buffer) out.push(buffer);
      buffer = "";
      out.push(<AppleEmoji key={`${keyBase}-e${index}`} emoji={part} className={big ? "inline-block h-10 w-10 align-middle" : "apple-emoji"} />);
    } else {
      buffer += part;
    }
  });
  if (buffer) out.push(buffer);
  return out;
}

const TOKEN_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])|(@[\p{L}\p{N}._-]+)/gu;

/** Message text: Apple emoji, clickable links and highlighted @mentions. */
export function RichText({ text, mentionNames = [], big = false }: { text: string; mentionNames?: string[]; big?: boolean }) {
  const names = new Set(mentionNames.map((name) => name.toLowerCase()));
  const nodes: ReactNode[] = [];
  let last = 0;
  let index = 0;
  for (const match of text.matchAll(TOKEN_RE)) {
    const start = match.index ?? 0;
    if (start > last) nodes.push(...emojify(text.slice(last, start), `t${index}`, big));
    const [token, url, mention] = match;
    if (url) {
      nodes.push(
        <a key={`u${index}`} href={url} target="_blank" rel="noreferrer noopener" className="break-all underline underline-offset-2">
          {url}
        </a>,
      );
    } else if (mention && (names.has(mention.slice(1).toLowerCase()) || /^@(all|everyone)$/i.test(mention))) {
      nodes.push(
        <span key={`m${index}`} className="chat-mention">
          {mention}
        </span>,
      );
    } else {
      nodes.push(...emojify(token, `x${index}`, big));
    }
    last = start + token.length;
    index += 1;
  }
  if (last < text.length) nodes.push(...emojify(text.slice(last), "end", big));
  return (
    <>
      {nodes.map((node, i) => (
        <Fragment key={i}>{node}</Fragment>
      ))}
    </>
  );
}

/** Apple-style emoji picker that follows the light/dark theme. */
export function EmojiPicker({ onPick, height = 380, width = 320 }: { onPick: (emoji: string) => void; height?: number; width?: number }) {
  const { theme } = usePreferences();
  return (
    <Picker
      className="collabo-emoji"
      emojiStyle={EmojiStyle.APPLE}
      theme={theme === "dark" ? Theme.DARK : Theme.LIGHT}
      onEmojiClick={(data: EmojiClickData) => onPick(data.emoji)}
      lazyLoadEmojis
      height={height}
      width={width}
      previewConfig={{ showPreview: false }}
      searchPlaceholder="Search emoji"
    />
  );
}
