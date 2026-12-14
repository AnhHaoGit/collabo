import { createHash, randomUUID } from "node:crypto";
import { jsonError } from "@/lib/api-response";
import { looksRight } from "@/lib/file-check";
import { addressOf, logSecurity, take } from "@/lib/security";
import { getCurrentUser } from "@/lib/session";

const IMAGE_LIMIT = 8 * 1024 * 1024;
const VIDEO_LIMIT = 60 * 1024 * 1024;

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];

/* Campaign briefs and guidelines. Sent with purpose=document. */
const DOCUMENT_LIMIT = 20 * 1024 * 1024;
const DOCUMENT_EXTENSIONS = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "zip"];
/* Chat attachments that are not images or videos. Sent with purpose=chat. */
const CHAT_EXTENSIONS = [...DOCUMENT_EXTENSIONS, "rar", "7z", "mp3", "wav", "m4a", "key", "numbers", "pages", "psd", "ai", "fig", "sketch", "json", "md", "rtf"];

function missingConfig() {
  const values = [
    process.env.CLOUDINARY_CLOUD_NAME,
    process.env.CLOUDINARY_API_KEY,
    process.env.CLOUDINARY_API_SECRET,
  ];

  return values.some((value) => !value);
}

const WRONG_CONTENT = "This file is damaged, or it is not the type its name says.";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError("You need to sign in first.", 401);
  if (!(await take("upload", user.id))) {
    await logSecurity("upload blocked", user.email, addressOf(request));
    return jsonError("You sent a lot of files. Please wait ten minutes.", 429);
  }

  if (missingConfig()) {
    return Response.json(
      {
        error:
          "Uploads are not set up yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET to .env.local.",
      },
      { status: 503 },
    );
  }

  let form: FormData;

  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "The upload was not readable." }, { status: 400 });
  }

  const file = form.get("file");

  if (!(file instanceof File)) {
    return Response.json({ error: "Choose a file first." }, { status: 422 });
  }

  if (form.get("purpose") === "document") {
    return uploadDocument(file);
  }

  if (form.get("purpose") === "chat" && !file.type.startsWith("image/") && !file.type.startsWith("video/")) {
    return uploadDocument(file, CHAT_EXTENSIONS);
  }

  const isVideo = file.type.startsWith("video/");
  const isImage = file.type.startsWith("image/");

  if (!isImage && !isVideo) {
    return Response.json(
      { error: "Only images and videos can be uploaded." },
      { status: 415 },
    );
  }

  if (isImage && !IMAGE_TYPES.includes(file.type)) {
    return Response.json(
      { error: "Use a JPEG, PNG, WebP, GIF or AVIF image." },
      { status: 415 },
    );
  }

  if (isVideo && !VIDEO_TYPES.includes(file.type)) {
    return Response.json(
      { error: "Use an MP4, MOV or WebM video." },
      { status: 415 },
    );
  }

  const limit = isVideo ? VIDEO_LIMIT : IMAGE_LIMIT;

  if (file.size > limit) {
    return Response.json(
      {
        error: isVideo
          ? "The video is larger than 60 MB. Please use a smaller file."
          : "The image is larger than 8 MB. Please use a smaller file.",
      },
      { status: 413 },
    );
  }

  if (!(await looksRight(file))) return jsonError(WRONG_CONTENT, 415);

  const cloud = process.env.CLOUDINARY_CLOUD_NAME as string;
  const apiKey = process.env.CLOUDINARY_API_KEY as string;
  const apiSecret = process.env.CLOUDINARY_API_SECRET as string;

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const folder = `collabo/${isVideo ? "videos" : "images"}`;
  const publicId = `${folder}/${randomUUID()}`;

  const signature = createHash("sha1")
    .update(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`)
    .digest("hex");

  const upload = new FormData();
  upload.append("file", file);
  upload.append("api_key", apiKey);
  upload.append("timestamp", timestamp);
  upload.append("public_id", publicId);
  upload.append("signature", signature);

  try {
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloud}/${isVideo ? "video" : "image"}/upload`,
      { method: "POST", body: upload },
    );

    const data = (await response.json().catch(() => ({}))) as {
      secure_url?: string;
      error?: { message?: string };
    };

    if (!response.ok || !data.secure_url) {
      return Response.json(
        { error: data.error?.message ?? "Cloudinary rejected this file." },
        { status: 502 },
      );
    }

    return Response.json({ url: data.secure_url });
  } catch {
    return Response.json(
      { error: "The upload failed. Check your connection and try again." },
      { status: 502 },
    );
  }
}

async function uploadDocument(file: File, allowed: string[] = DOCUMENT_EXTENSIONS) {
  const extension = (file.name.split(".").pop() ?? "").toLowerCase();

  if (!allowed.includes(extension)) {
    return Response.json(
      {
        error:
          allowed === DOCUMENT_EXTENSIONS
            ? "Use a PDF, Word, Excel, PowerPoint, TXT, CSV or ZIP file."
            : "This file type can't be sent. Try a document, archive, audio or design file.",
      },
      { status: 415 },
    );
  }

  if (file.size > DOCUMENT_LIMIT) {
    return Response.json(
      { error: "The file is larger than 20 MB. Please use a smaller file." },
      { status: 413 },
    );
  }

  if (!(await looksRight(file, extension))) return jsonError(WRONG_CONTENT, 415);

  const cloud = process.env.CLOUDINARY_CLOUD_NAME as string;
  const apiKey = process.env.CLOUDINARY_API_KEY as string;
  const apiSecret = process.env.CLOUDINARY_API_SECRET as string;

  const timestamp = Math.floor(Date.now() / 1000).toString();
  /* Raw files keep their extension in the public id so links download correctly. */
  const publicId = `collabo/documents/${randomUUID()}.${extension}`;
  const signature = createHash("sha1")
    .update(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`)
    .digest("hex");

  const upload = new FormData();
  upload.append("file", file);
  upload.append("api_key", apiKey);
  upload.append("timestamp", timestamp);
  upload.append("public_id", publicId);
  upload.append("signature", signature);

  try {
    const response = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/raw/upload`, {
      method: "POST",
      body: upload,
    });
    const data = (await response.json().catch(() => ({}))) as {
      secure_url?: string;
      error?: { message?: string };
    };

    if (!response.ok || !data.secure_url) {
      return Response.json(
        { error: data.error?.message ?? "Cloudinary rejected this file." },
        { status: 502 },
      );
    }

    return Response.json({ url: data.secure_url, name: file.name, size: file.size, type: file.type });
  } catch {
    return Response.json(
      { error: "The upload failed. Check your connection and try again." },
      { status: 502 },
    );
  }
}
