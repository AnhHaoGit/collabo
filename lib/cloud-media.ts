import { createHash } from "node:crypto";
import { getDatabase } from "@/lib/mongodb";

/* Files we uploaded to Cloudinary: removed from the cloud once nothing in the
   app points at them any more. Seeded or external links are never touched. */

type Asset = { resourceType: "image" | "video" | "raw"; publicId: string };

function config() {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  return cloud && apiKey && apiSecret ? { cloud, apiKey, apiSecret } : null;
}

/** Reads the resource type and public id out of one of our delivery URLs. */
export function parseAsset(url: string): Asset | null {
  const settings = config();
  if (!settings) return null;
  const prefix = `https://res.cloudinary.com/${settings.cloud}/`;
  if (!url.startsWith(prefix)) return null;
  const match = url.slice(prefix.length).match(/^(image|video|raw)\/upload\/(?:.*?\/)?(?:v\d+\/)?(collabo\/[^?#]+)$/);
  if (!match) return null;
  const resourceType = match[1] as Asset["resourceType"];
  const path = decodeURIComponent(match[2]);
  /* Raw files keep their extension in the public id; images and videos do not. */
  const publicId = resourceType === "raw" ? path : path.replace(/\.[a-z0-9]+$/i, "");
  return { resourceType, publicId };
}

function sign(params: Record<string, string>, secret: string) {
  const text = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(text + secret).digest("hex");
}

/** Signed, short-lived link that downloads a raw file even when the account
    blocks public delivery of PDFs and archives. */
export function signedDownloadUrl(url: string): string | null {
  const settings = config();
  const asset = parseAsset(url);
  if (!settings || !asset) return null;
  const params = { public_id: asset.publicId, timestamp: String(Math.floor(Date.now() / 1000)), type: "upload" };
  const query = new URLSearchParams({ ...params, api_key: settings.apiKey, signature: sign(params, settings.apiSecret) });
  return `https://api.cloudinary.com/v1_1/${settings.cloud}/${asset.resourceType}/download?${query}`;
}

/** Every one of our Cloudinary URLs found anywhere inside a value. */
export function mediaUrls(value: unknown, found = new Set<string>()): Set<string> {
  if (typeof value === "string") {
    if (value.includes("res.cloudinary.com/") && parseAsset(value)) found.add(value);
  } else if (Array.isArray(value)) {
    for (const item of value) mediaUrls(item, found);
  } else if (value && typeof value === "object" && !(value instanceof Date) && !("_bsontype" in value)) {
    for (const item of Object.values(value)) mediaUrls(item, found);
  }
  return found;
}

/* Where uploaded files can be referenced. A file still used in any of these
   places (a forwarded message, a copied campaign) is kept. */
const REFERENCES: Record<string, string[]> = {
  users: ["avatarUrl", "kol.coverUrl", "kol.featured.url"],
  brands: ["logoUrl", "coverUrl", "productMedia.url"],
  agencies: ["logoUrl", "coverUrl", "productMedia.url"],
  campaigns: ["brandSnapshot.logoUrl", "fields.overview.coverUrl", "fields.products.items.media.url", "fields.resources.files.url"],
  conversations: ["avatarUrl"],
  messages: ["attachments.url"],
  campaign_assets: ["url", "extras.url"],
  campaign_deliverables: ["attachments.url"],
};

async function stillUsed(url: string) {
  const database = await getDatabase();
  for (const [name, paths] of Object.entries(REFERENCES)) {
    const hit = await database.collection(name).findOne({ $or: paths.map((path) => ({ [path]: url })) }, { projection: { _id: 1 } });
    if (hit) return true;
  }
  return false;
}

async function destroy(asset: Asset) {
  const settings = config();
  if (!settings) return;
  const params = { invalidate: "true", public_id: asset.publicId, timestamp: String(Math.floor(Date.now() / 1000)) };
  const body = new URLSearchParams({ ...params, api_key: settings.apiKey, signature: sign(params, settings.apiSecret) });
  const response = await fetch(`https://api.cloudinary.com/v1_1/${settings.cloud}/${asset.resourceType}/destroy`, { method: "POST", body });
  if (!response.ok) throw new Error(`Cloudinary destroy failed (${response.status}).`);
}

/** Deletes the given files from Cloudinary unless something still uses them.
    Call it after the database change has been written. */
export async function releaseMedia(urls: Iterable<string>): Promise<void> {
  for (const url of new Set(urls)) {
    const asset = parseAsset(url);
    if (!asset) continue;
    try {
      if (await stillUsed(url)) continue;
      await destroy(asset);
    } catch (error) {
      console.error("[media] Could not delete a file from Cloudinary:", error instanceof Error ? error.message : error);
    }
  }
}

/** Releases files that were in `before` but are gone from `after`. Runs in the
    background so a slow cloud call never holds up the save. */
export function releaseRemoved(before: unknown, after: unknown): void {
  const kept = mediaUrls(after);
  const removed = [...mediaUrls(before)].filter((url) => !kept.has(url));
  if (removed.length) void releaseMedia(removed);
}
