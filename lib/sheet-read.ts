/* Reads .csv and .xlsx files inside the browser. An order file itself never
   leaves the computer, because shop exports hold names, phones and addresses. */

export type Cell = string | number;

const MAX_XML = 120 * 1024 * 1024;

export async function readSheets(file: File, maxRows: number): Promise<{ name: string; rows: Cell[][] }[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return readXlsx(bytes, maxRows);
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new Error("This is an old .xls file or it has a password. Save it as .xlsx or .csv first.");
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe;
  return [{ name: "", rows: readCsv(new TextDecoder(utf16 ? "utf-16le" : "utf-8").decode(bytes), maxRows) }];
}

/* ------------------------------------------------------------------ */
/* CSV                                                                 */
/* ------------------------------------------------------------------ */

export function readCsv(source: string, maxRows: number): Cell[][] {
  const text = source.replace(/^﻿/, "");
  const first = text.slice(0, text.search(/[\r\n]/) === -1 ? undefined : text.search(/[\r\n]/));
  const separator = [",", ";", "\t"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endRow = () => {
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push(row);
    row = [];
    cell = "";
  };
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"' && !cell.trim()) {
      quoted = true;
      cell = "";
    } else if (char === separator) {
      row.push(cell.trim());
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      endRow();
      if (rows.length > maxRows) return rows;
    } else cell += char;
  }
  endRow();
  return rows;
}

/* ------------------------------------------------------------------ */
/* XLSX: a zip with one XML file per sheet                             */
/* ------------------------------------------------------------------ */

async function unzip(bytes: Uint8Array): Promise<(name: string) => Promise<string | null>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error("This file is damaged. Download it from the shop again.");
  const files = new Map<string, { method: number; size: number; full: number; at: number }>();
  let at = view.getUint32(end + 16, true);
  for (let count = view.getUint16(end + 10, true); count > 0; count -= 1) {
    const nameLength = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    files.set(name.replace(/^\//, ""), { method: view.getUint16(at + 10, true), size: view.getUint32(at + 20, true), full: view.getUint32(at + 24, true), at: view.getUint32(at + 42, true) });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return async (name) => {
    const entry = files.get(name);
    if (!entry) return null;
    if (entry.full > MAX_XML) throw new Error("This file is too large. Export a shorter period.");
    const start = entry.at + 30 + view.getUint16(entry.at + 26, true) + view.getUint16(entry.at + 28, true);
    const data = bytes.slice(start, start + entry.size);
    if (entry.method === 0) return new TextDecoder().decode(data);
    return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  };
}

const xml = (source: string) => new DOMParser().parseFromString(source, "application/xml");
/* Some exporters write a namespace prefix such as <x:row>, so tags are matched by local name. */
const all = (node: Document | Element, tag: string) => Array.from(node.getElementsByTagNameNS("*", tag));
const textOf = (node: Element) => all(node, "t").filter((item) => (item.parentNode as Element | null)?.localName !== "rPh").map((item) => item.textContent ?? "").join("");

function columnOf(reference: string): number {
  let index = 0;
  for (const letter of reference.replace(/[^A-Z]/g, "")) index = index * 26 + letter.charCodeAt(0) - 64;
  return index - 1;
}

async function readXlsx(bytes: Uint8Array, maxRows: number): Promise<{ name: string; rows: Cell[][] }[]> {
  const open = await unzip(bytes);
  const book = await open("xl/workbook.xml");
  if (!book) throw new Error("This is not an Excel workbook.");
  const links = new Map(all(xml((await open("xl/_rels/workbook.xml.rels")) ?? "<r/>"), "Relationship").map((item) => [item.getAttribute("Id"), item.getAttribute("Target") ?? ""]));
  const strings = await open("xl/sharedStrings.xml");
  const shared = strings ? all(xml(strings), "si").map(textOf) : [];

  const sheets: { name: string; rows: Cell[][] }[] = [];
  for (const sheet of all(xml(book), "sheet")) {
    const id = Array.from(sheet.attributes).find((attribute) => attribute.localName === "id")?.value ?? "";
    const target = links.get(id);
    const source = target ? await open(target.startsWith("/") ? target.slice(1) : `xl/${target}`) : null;
    if (!source) continue;
    const rows: Cell[][] = [];
    for (const row of all(xml(source), "row")) {
      const cells: Cell[] = [];
      for (const cell of all(row, "c")) {
        const type = cell.getAttribute("t");
        const raw = all(cell, "v")[0]?.textContent ?? "";
        const reference = cell.getAttribute("r");
        const value = type === "s" ? shared[Number(raw)] ?? "" : type === "inlineStr" ? textOf(cell) : type === "str" || type === "b" || type === "d" || type === "e" ? raw : raw === "" ? "" : Number(raw);
        cells[reference ? columnOf(reference) : cells.length] = typeof value === "string" ? value.trim() : value;
      }
      const filled = Array.from(cells, (value) => value ?? "");
      if (filled.some((value) => value !== "")) rows.push(filled);
      if (rows.length > maxRows) break;
    }
    if (rows.length) sheets.push({ name: sheet.getAttribute("name") ?? "", rows });
  }
  return sheets;
}
