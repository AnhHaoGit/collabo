/* The browser names a file's type, so the first bytes are checked too. */

const ascii = (bytes: Uint8Array, start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));

const IMAGE_OR_VIDEO: Record<string, (bytes: Uint8Array) => boolean> = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) => b[0] === 0x89 && ascii(b, 1, 4) === "PNG",
  "image/gif": (b) => ascii(b, 0, 4) === "GIF8",
  "image/webp": (b) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP",
  "image/avif": (b) => ascii(b, 4, 8) === "ftyp",
  "video/mp4": (b) => ascii(b, 4, 8) === "ftyp",
  /* Older QuickTime files may start with another part than ftyp. */
  "video/quicktime": (b) => ["ftyp", "moov", "mdat", "wide", "free", "skip"].includes(ascii(b, 4, 8)),
  "video/webm": (b) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3,
};

const ZIP = (b: Uint8Array) => ascii(b, 0, 2) === "PK";
const DOCUMENT: Record<string, (bytes: Uint8Array) => boolean> = {
  /* A PDF may have a few bytes before its header. */
  pdf: (b) => ascii(b, 0, b.length).includes("%PDF-"),
  zip: ZIP,
  docx: ZIP,
  xlsx: ZIP,
  pptx: ZIP,
};

const PROGRAM = (b: Uint8Array) => ascii(b, 0, 2) === "MZ" || ascii(b, 1, 4) === "ELF";

/** False when the content is not what the type or the file name says. */
export async function looksRight(file: File, extension?: string): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  if (PROGRAM(bytes)) return false;
  const check = extension ? DOCUMENT[extension] : IMAGE_OR_VIDEO[file.type];
  return check ? check(bytes) : true;
}
