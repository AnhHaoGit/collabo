import { jsonError } from "@/lib/api-response";
import { currentViewer } from "@/lib/campaign-api";
import { parseAsset, signedDownloadUrl } from "@/lib/cloud-media";

/* Types a browser can show in a tab. Anything else is downloaded. */
const INLINE = ["application/pdf", "text/plain", "text/csv", "text/markdown", "application/json", "audio/mpeg", "audio/wav", "audio/x-wav", "audio/mp4"];

/**
 * Opens a file sent in chat or attached to a campaign. Cloudinary blocks public
 * delivery of PDFs and archives on many accounts, so raw files are fetched with
 * a signed link and streamed back from here.
 */
export async function GET(request: Request) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);

  const params = new URL(request.url).searchParams;
  const url = params.get("url") ?? "";
  const name = (params.get("name") ?? "").replace(/[\r\n"\\/]/g, "").slice(0, 160) || "file";
  const asset = parseAsset(url);
  if (!asset) return jsonError("This file link is not valid.", 400);

  /* Images and videos are delivered publicly, so just send the browser there. */
  if (asset.resourceType !== "raw") return Response.redirect(url, 302);

  const signed = signedDownloadUrl(url);
  if (!signed) return jsonError("File storage is not set up.", 503);

  const upstream = await fetch(signed).catch(() => null);
  if (!upstream?.ok || !upstream.body) return jsonError("We couldn't open this file. It may have been deleted.", 404);

  const type = upstream.headers.get("content-type")?.split(";")[0] || "application/octet-stream";
  const inline = params.get("download") !== "1" && INLINE.includes(type);
  const headers = new Headers({
    "content-type": type,
    "content-disposition": `${inline ? "inline" : "attachment"}; filename="${name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
    "cache-control": "private, max-age=300",
    "x-content-type-options": "nosniff",
  });
  const length = upstream.headers.get("content-length");
  if (length) headers.set("content-length", length);
  return new Response(upstream.body, { headers });
}
