import type { SheetData } from "@/lib/doc-types";
import { evaluateSheet } from "@/lib/sheet-formula";
import type { Cell } from "@/lib/sheet-read";

/** A Collabo sheet as plain rows. Column names come first, formulas are worked out. */
export function sheetCells(sheet: SheetData): Cell[][] {
  const values = evaluateSheet(sheet.rows);
  const rows = sheet.rows.map((row, r) => sheet.columns.map((_, c): Cell => {
    const raw = (row[c] ?? "").trim();
    /* Typed text stays as typed, so 200.000 is not read as 200. */
    return raw.startsWith("=") ? values[r]?.[c]?.value ?? "" : raw;
  }));
  return [sheet.columns.map((column) => column.name), ...rows].filter((row) => row.some((cell) => cell !== ""));
}

/** A Collabo doc as plain rows: one for each table row, paragraph and list item. Browser only. */
export function docCells(html: string): Cell[][] {
  const page = new DOMParser().parseFromString(html, "text/html");
  const tidy = (node: Element) => (node.textContent ?? "").replace(/\s+/g, " ").trim();
  return Array.from(page.querySelectorAll("tr, p, li, h1, h2, h3, blockquote"))
    .filter((node) => node.tagName === "TR" || !node.parentElement?.closest("tr, li, blockquote"))
    .map((node) => (node.tagName === "TR" ? Array.from(node.children).map(tidy) : [tidy(node)]))
    .filter((row) => row.some(Boolean));
}
