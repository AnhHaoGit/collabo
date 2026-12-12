"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  PlayIcon,
} from "@/components/icons";
import type { MediaItem } from "@/lib/profile";
import { youtubeId } from "@/lib/social-links";

/** A uniform grid of photos and videos. Click any tile to open it larger. */
export function Gallery({
  items,
  emptyText,
}: {
  items: MediaItem[];
  emptyText: string;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const close = useCallback(() => setOpenIndex(null), []);
  const step = useCallback(
    (delta: number) =>
      setOpenIndex((current) =>
        current === null
          ? null
          : (current + delta + items.length) % items.length,
      ),
    [items.length],
  );

  useEffect(() => {
    if (openIndex === null) {
      return;
    }

    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        close();
      }

      if (event.key === "ArrowRight") {
        step(1);
      }

      if (event.key === "ArrowLeft") {
        step(-1);
      }
    }

    document.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [openIndex, close, step]);

  if (!items.length) {
    return (
      <p className="rounded-2xl border border-dashed border-sand/70 bg-cream/60 px-4 py-8 text-center text-[12.5px] leading-relaxed text-ink-soft">
        {emptyText}
      </p>
    );
  }

  const active = openIndex === null ? null : items[openIndex];

  return (
    <>
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {items.map((item, index) => (
          <li key={`${item.url}-${index}`}>
            <button
              type="button"
              className="group relative block w-full overflow-hidden rounded-2xl border border-line bg-mist"
              onClick={() => setOpenIndex(index)}
              aria-label={item.caption || `Open item ${index + 1}`}
            >
              <span className="block aspect-[4/5] w-full">
                {item.kind === "video" && !youtubeId(item.url) ? (
                  <video
                    src={item.url}
                    className="h-full w-full object-cover"
                    muted
                    playsInline
                    preload="metadata"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.kind === "video" ? `https://i.ytimg.com/vi/${youtubeId(item.url)}/hqdefault.jpg` : item.url}
                    alt={item.caption || ""}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    referrerPolicy="no-referrer"
                  />
                )}
              </span>
              {item.kind === "video" ? (
                <span className="absolute left-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/55 text-white">
                  <PlayIcon className="h-3.5 w-3.5" />
                </span>
              ) : null}
              {item.caption ? (
                <span className="absolute inset-x-0 bottom-0 block truncate bg-gradient-to-t from-black/65 to-transparent px-3 pb-2 pt-6 text-left text-[11.5px] text-white">
                  {item.caption}
                </span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>

      {active ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={active.caption || "Media"}
          className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-black/85 p-4"
          onClick={close}
        >
          <div
            className="flex w-full max-w-3xl flex-col items-center"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex w-full items-center justify-between gap-3 pb-3 text-white/80">
              <p className="truncate text-[12px]">{active.caption}</p>
              <button
                type="button"
                className="rounded-full border border-white/30 px-3 py-1 text-[11px] uppercase tracking-[0.14em] transition-colors hover:bg-white/10"
                onClick={close}
              >
                Close
              </button>
            </div>

            <div className="flex w-full items-center gap-2">
              <button
                type="button"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/30 text-white transition-colors hover:bg-white/10"
                aria-label="Previous"
                onClick={() => step(-1)}
              >
                <ArrowLeftIcon className="h-4 w-4" />
              </button>

              <div className="min-w-0 flex-1 overflow-hidden rounded-2xl bg-black">
                {active.kind === "video" && youtubeId(active.url) ? (
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${youtubeId(active.url)}`}
                    title={active.caption || "YouTube video"}
                    className="aspect-video w-full"
                    allow="encrypted-media; picture-in-picture; fullscreen"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                ) : active.kind === "video" ? (
                  <video
                    src={active.url}
                    className="max-h-[75vh] w-full"
                    controls
                    autoPlay
                    playsInline
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={active.url}
                    alt={active.caption || ""}
                    className="max-h-[75vh] w-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                )}
              </div>

              <button
                type="button"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/30 text-white transition-colors hover:bg-white/10"
                aria-label="Next"
                onClick={() => step(1)}
              >
                <ArrowRightIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
