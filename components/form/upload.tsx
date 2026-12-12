"use client";

import { youtubeId } from "@/lib/social-links";
import { useRef, useState } from "react";
import { toast } from "react-toastify";
import { PlusIcon, TrashIcon } from "@/components/icons";
import type { MediaItem } from "@/lib/profile";

const IMAGE_LIMIT = 8 * 1024 * 1024;
const VIDEO_LIMIT = 60 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];

export const IMAGE_HINT = "JPEG, PNG, WebP, GIF or AVIF · up to 8 MB";
export const VIDEO_HINT = "MP4, MOV or WebM · up to 60 MB";

async function sendFile(file: File): Promise<string> {
  const isVideo = file.type.startsWith("video/");
  const limit = isVideo ? VIDEO_LIMIT : IMAGE_LIMIT;

  if (!(isVideo ? VIDEO_TYPES : IMAGE_TYPES).includes(file.type)) {
    throw new Error(isVideo ? "Use an MP4, MOV or WebM video." : "Use a JPEG, PNG, WebP, GIF or AVIF image.");
  }

  if (file.size > limit) {
    throw new Error(
      isVideo
        ? "This video is larger than 60 MB."
        : "This image is larger than 8 MB.",
    );
  }

  const form = new FormData();
  form.append("file", file);

  const response = await fetch("/api/upload", { method: "POST", body: form });
  const data = (await response.json().catch(() => ({}))) as {
    url?: string;
    error?: string;
  };

  if (!response.ok || !data.url) {
    throw new Error(data.error ?? "The upload failed.");
  }

  return data.url;
}

export function UploadField({
  label,
  hint,
  kind = "image",
  shape = "inline",
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  kind?: "image" | "video";
  shape?: "inline" | "avatar" | "cover";
  value: string;
  onChange: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) {
      return;
    }

    setBusy(true);

    try {
      const url = await sendFile(file);
      onChange(url);
      toast.success("Uploaded.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The upload failed.");
    } finally {
      setBusy(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  const previewClass =
    shape === "avatar"
      ? "h-20 w-20 rounded-full"
      : shape === "cover"
        ? "h-28 w-full rounded-2xl sm:h-36"
        : "h-24 w-24 rounded-2xl";

  return (
    <div>
      <span className="field-label">
        <span>{label}</span>
      </span>

      <div className="flex flex-wrap items-center gap-3">
        <div
          className={`grid shrink-0 place-items-center overflow-hidden border border-dashed border-sand/80 bg-cream text-ink-faint ${previewClass}`}
        >
          {value ? (
            kind === "video" ? (
              <video src={value} className="h-full w-full object-cover" muted />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={value}
                alt={label}
                className="h-full w-full object-cover"
                referrerPolicy="no-referrer"
              />
            )
          ) : (
            <span className="text-[11px] uppercase tracking-[0.14em]">
              {busy ? "…" : kind === "video" ? "Video" : "Image"}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <PlusIcon className="h-3.5 w-3.5" />
            {busy ? "Uploading…" : value ? "Replace" : "Upload"}
          </button>
          {value ? (
            <button
              type="button"
              className="icon-button"
              aria-label="Remove file"
              onClick={() => onChange("")}
            >
              <TrashIcon className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={kind === "video" ? "video/*" : "image/*"}
          className="hidden"
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
      </div>

      <span className="field-hint block">
        {hint ? `${hint} · ` : ""}
        {kind === "video" ? VIDEO_HINT : IMAGE_HINT}
      </span>
    </div>
  );
}

export function MediaUploader({
  label,
  hint,
  items,
  onChange,
  max = 12,
}: {
  label: string;
  hint?: string;
  items: MediaItem[];
  onChange: (next: MediaItem[]) => void;
  max?: number;
}) {
  const imageRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File | undefined, kind: "image" | "video") {
    if (!file) {
      return;
    }

    if (items.length >= max) {
      toast.info(`You can add up to ${max} files.`);
      return;
    }

    setBusy(true);

    try {
      const url = await sendFile(file);
      onChange([...items, { kind, url, caption: "" }]);
      toast.success("Uploaded.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The upload failed.");
    } finally {
      setBusy(false);
      if (imageRef.current) imageRef.current.value = "";
      if (videoRef.current) videoRef.current.value = "";
    }
  }

  function updateAt(index: number, caption: string) {
    onChange(
      items.map((item, i) => (i === index ? { ...item, caption } : item)),
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="field-label mb-0">
          <span>{label}</span>
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={busy}
            onClick={() => imageRef.current?.click()}
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Photo
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={busy}
            onClick={() => videoRef.current?.click()}
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Video
          </button>
        </div>
      </div>

      <input
        ref={imageRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => void handleFile(event.target.files?.[0], "image")}
      />
      <input
        ref={videoRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(event) => void handleFile(event.target.files?.[0], "video")}
      />
      <span className="field-hint mt-1.5 block">
        {hint ? `${hint} · ` : ""}Photos up to 8 MB, videos up to 60 MB · {items.length}/{max} files
      </span>

      {items.length ? (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, index) => (
            <li
              key={`${item.url}-${index}`}
              className="overflow-hidden rounded-2xl border border-line bg-cream"
            >
              <div className="relative h-32 bg-mist">
                {item.kind === "video" && !youtubeId(item.url) ? (
                  <video
                    src={item.url}
                    className="h-full w-full object-cover"
                    muted
                    playsInline
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.kind === "video" ? `https://i.ytimg.com/vi/${youtubeId(item.url)}/hqdefault.jpg` : item.url}
                    alt={item.caption || label}
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                )}
                <button
                  type="button"
                  className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-white/90 text-danger shadow-soft"
                  aria-label="Remove file"
                  onClick={() =>
                    onChange(items.filter((_, i) => i !== index))
                  }
                >
                  <TrashIcon className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                className="w-full border-0 bg-transparent px-3 py-2 text-[12px] text-ink outline-none"
                value={item.caption}
                maxLength={80}
                placeholder="Caption"
                onChange={(event) => updateAt(index, event.target.value)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-2xl border border-dashed border-sand/70 bg-cream/70 px-4 py-5 text-[12.5px] text-ink-soft">
          {hint ?? "No file yet."}
        </p>
      )}
    </div>
  );
}
