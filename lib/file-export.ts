"use client";

/* Downloads Collabo files as real Word (.docx), Excel (.xlsx), CSV, HTML or a
   printable PDF page. Runs in the browser with no extra packages: the Office
   files are small ZIP archives of XML written here. */

import { sanitizeHtml } from "@/components/files/shared";
import { PAIR_META, PARTY_LABEL, SMART_FIELDS, smartFieldText, type CellStyle, type DocumentView, type SheetData, type SmartField } from "@/lib/doc-types";
import { columnLetter, evaluateSheet } from "@/lib/sheet-formula";
import { DEFAULT_CURRENCY, currencyInfo, formatMoney, moneyText } from "@/lib/money";

export type ExportFormat = "docx" | "pdf" | "html" | "xlsx" | "csv";

export const EXPORT_META: Record<ExportFormat, { label: string; hint: string }> = {
  docx: { label: "Word (.docx)", hint: "Opens in Word, Google Docs, Pages" },
  pdf: { label: "PDF", hint: "Print or save as PDF" },
  html: { label: "Web page (.html)", hint: "A single file for the browser" },
  xlsx: { label: "Excel (.xlsx)", hint: "Keeps formulas and formatting" },
  csv: { label: "CSV (.csv)", hint: "Plain values for any app" },
};

export function exportFormats(kind: DocumentView["kind"]): ExportFormat[] {
  if (kind === "sheet") return ["xlsx", "csv", "pdf"];
  if (kind === "contract") return ["docx", "pdf"];
  return ["docx", "pdf", "html"];
}

/* ------------------------------------------------------------------ */
/* ZIP (stored, no compression)                                        */
/* ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function zip(files: Record<string, string>): Blob {
  const encoder = new TextEncoder();
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const [path, content] of Object.entries(files)) {
    const name = encoder.encode(path);
    const data = encoder.encode(content);
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(8, 0, true);
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    parts.push(new Uint8Array(local.buffer), name, data);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true);
    entry.setUint16(10, 0, true);
    entry.setUint16(12, time, true);
    entry.setUint16(14, date, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, data.length, true);
    entry.setUint32(24, data.length, true);
    entry.setUint16(28, name.length, true);
    entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), name);
    offset += 30 + name.length + data.length;
  }

  const size = central.reduce((sum, item) => sum + item.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  const count = Object.keys(files).length;
  end.setUint16(8, count, true);
  end.setUint16(10, count, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)] as BlobPart[], { type: "application/zip" });
}

const xml = (value: string) =>
  value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

function fileName(title: string, extension: string) {
  const base = title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 100) || "Collabo file";
  return `${base}.${extension}`;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const day = (value: string) => (value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** The doc or contract text with smart fields replaced by their values. */
export function filledHtml(file: DocumentView): string {
  const clean = sanitizeHtml(file.html);
  if (!file.contract) return clean;
  const holder = document.createElement("div");
  holder.innerHTML = clean;
  holder.querySelectorAll<HTMLSpanElement>("span[data-field]").forEach((span) => {
    const id = span.dataset.field as SmartField;
    span.textContent = SMART_FIELDS.some((field) => field.id === id) ? smartFieldText(id, file.contract!) : "—";
  });
  return holder.innerHTML;
}

const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Full contract (parties, terms, text and signatures) as simple HTML. */
function contractHtml(file: DocumentView): string {
  const contract = file.contract!;
  const terms = contract.terms;
  const rows: [string, string][] = [
    ["Dates", `${day(terms.startDate)} – ${day(terms.endDate)}`],
    ["Total fee", `${formatMoney(terms.fee, file.contract!.campaign.currency)}${terms.fee ? (terms.vatIncluded ? " (VAT included)" : " (before VAT)") : ""}`],
    ["Payments", smartFieldText("payments", contract)],
    ["Usage rights", smartFieldText("usage", contract)],
    ["Exclusivity", smartFieldText("exclusivity", contract)],
    ["Revisions / review", `${terms.revisions} rounds · ${terms.approvalDays} working days`],
    ...(terms.kpis ? [["KPIs", terms.kpis] as [string, string]] : []),
    ...(terms.rules ? [["Content rules", terms.rules] as [string, string]] : []),
    ...(terms.cancellation ? [["Cancellation", terms.cancellation] as [string, string]] : []),
  ];
  const parties = contract.parties
    .map(
      (party, index) =>
        `<td><strong>Party ${index ? "B" : "A"} · ${esc(PARTY_LABEL[party.kind])}</strong><br>${esc(party.name)}<br>Signer: ${esc(party.representative?.username ?? "—")}${party.representativeTitle ? `, ${esc(party.representativeTitle)}` : ""}</td>`,
    )
    .join("");
  const signatures = contract.parties
    .map((party) =>
      party.signature
        ? `<td><strong>For ${esc(party.name)}</strong><br><em>${esc(party.signature.name)}</em><br>${esc(party.signature.title || party.representative?.username || "")} · signed ${esc(when(party.signature.signedAt))}</td>`
        : `<td><strong>For ${esc(party.name)}</strong><br><br>Not signed yet</td>`,
    )
    .join("");
  return [
    `<h1>${esc(file.title)}</h1>`,
    `<p>${esc(PAIR_META[contract.pairType].label)} contract · Campaign: ${esc(contract.campaign.name)}</p>`,
    `<table><tbody><tr>${parties}</tr></tbody></table>`,
    `<h2>Key terms</h2>`,
    `<table><tbody>${rows.map(([label, value]) => `<tr><th>${esc(label)}</th><td>${esc(value).replace(/\n/g, "<br>")}</td></tr>`).join("")}</tbody></table>`,
    `<h3>Deliverables</h3>`,
    `<table><thead><tr><th>Platform</th><th>Format</th><th>Qty</th><th>Post by</th><th>Notes</th></tr></thead><tbody>${terms.deliverables
      .map((item) => `<tr><td>${esc(item.platform)}</td><td>${esc(item.format)}</td><td>${item.quantity}</td><td>${esc(day(item.dueDate))}</td><td>${esc(item.notes)}</td></tr>`)
      .join("")}</tbody></table>`,
    `<h2>Contract</h2>`,
    filledHtml(file),
    `<h2>Signatures</h2>`,
    `<table><tbody><tr>${signatures}</tr></tbody></table>`,
  ].join("");
}

/* ------------------------------------------------------------------ */
/* Word (.docx)                                                        */
/* ------------------------------------------------------------------ */

type Run = { b?: boolean; i?: boolean; u?: boolean; s?: boolean; sup?: boolean; sub?: boolean; color?: string; bg?: string; font?: string; size?: number; link?: string };

const FONT_SIZE_KEYWORDS: Record<string, number> = { "x-small": 10, small: 13, medium: 16, large: 18, "x-large": 24, "xx-large": 32, "xxx-large": 48 };

function cssColor(value: string): string | undefined {
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) return hex[1].toUpperCase();
  const rgb = value.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (rgb) return [rgb[1], rgb[2], rgb[3]].map((part) => Number(part).toString(16).padStart(2, "0")).join("").toUpperCase();
  return undefined;
}

class DocxWriter {
  private links: string[] = [];

  link(url: string): string {
    this.links.push(url);
    return `rIdL${this.links.length}`;
  }

  relationships(): string {
    return this.links.map((url, index) => `<Relationship Id="rIdL${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${xml(url)}" TargetMode="External"/>`).join("");
  }

  runs(node: Node, style: Run): string {
    let out = "";
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const text = child.textContent ?? "";
        if (text) out += this.run(text, style);
        return;
      }
      if (!(child instanceof HTMLElement)) return;
      const tag = child.tagName;
      if (tag === "BR") {
        out += "<w:r><w:br/></w:r>";
        return;
      }
      if (child.classList.contains("math-frac")) {
        const parts = Array.from(child.children).map((part) => part.textContent ?? "");
        out += this.run(`(${parts[0] ?? ""})/(${parts[1] ?? ""})`, style);
        return;
      }
      if (child.classList.contains("math-sqrt")) {
        const index = child.querySelector(".math-index")?.textContent ?? "";
        const radicand = child.querySelector(".math-rad")?.textContent ?? "";
        out += this.run(`${index ? `${index}` : ""}√(${radicand})`, style);
        return;
      }
      const next: Run = { ...style };
      if (tag === "STRONG" || tag === "B" || tag === "TH") next.b = true;
      if (tag === "EM" || tag === "I") next.i = true;
      if (tag === "U") next.u = true;
      if (tag === "S") next.s = true;
      if (tag === "SUP") next.sup = true;
      if (tag === "SUB") next.sub = true;
      const css = child.style;
      if (css?.fontWeight === "bold" || Number(css?.fontWeight) >= 600) next.b = true;
      if (css?.fontStyle === "italic") next.i = true;
      if (css?.color) next.color = cssColor(css.color) ?? next.color;
      if (css?.backgroundColor) next.bg = cssColor(css.backgroundColor) ?? next.bg;
      if (css?.fontFamily) next.font = css.fontFamily.split(",")[0].replace(/["']/g, "").trim();
      if (css?.fontSize) next.size = FONT_SIZE_KEYWORDS[css.fontSize] ?? (parseFloat(css.fontSize) || next.size);
      if (tag === "A") {
        const href = child.getAttribute("href") ?? "";
        if (/^(https?:|mailto:)/i.test(href)) {
          out += `<w:hyperlink r:id="${this.link(href)}">${this.runs(child, { ...next, u: true, color: "1D4ED8" })}</w:hyperlink>`;
          return;
        }
      }
      out += this.runs(child, next);
    });
    return out;
  }

  run(text: string, style: Run): string {
    const props = [
      style.font ? `<w:rFonts w:ascii="${xml(style.font)}" w:hAnsi="${xml(style.font)}" w:cs="${xml(style.font)}"/>` : "",
      style.b ? "<w:b/>" : "",
      style.i ? "<w:i/>" : "",
      style.s ? "<w:strike/>" : "",
      style.color ? `<w:color w:val="${style.color}"/>` : "",
      style.size ? `<w:sz w:val="${Math.round(style.size * 1.5)}"/>` : "",
      style.u ? '<w:u w:val="single"/>' : "",
      style.bg ? `<w:shd w:val="clear" w:color="auto" w:fill="${style.bg}"/>` : "",
      style.sup ? '<w:vertAlign w:val="superscript"/>' : style.sub ? '<w:vertAlign w:val="subscript"/>' : "",
    ].join("");
    const clean = text.replace(/\u200b/g, "");
    if (!clean) return "";
    return `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ""}<w:t xml:space="preserve">${xml(clean)}</w:t></w:r>`;
  }

  paragraph(element: HTMLElement | null, inner: string, props: string[] = []): string {
    const align = element?.style?.textAlign;
    const jc = align === "center" ? "center" : align === "right" ? "right" : align === "justify" ? "both" : "";
    const all = [...props, jc ? `<w:jc w:val="${jc}"/>` : ""].join("");
    return `<w:p>${all ? `<w:pPr>${all}</w:pPr>` : ""}${inner}</w:p>`;
  }

  blocks(root: Node, context: { list?: "ul" | "ol"; depth: number } = { depth: 0 }): string {
    let out = "";
    let loose = "";
    const flush = () => {
      if (loose.trim()) out += this.paragraph(null, loose);
      loose = "";
    };
    let counter = 0;
    root.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        if ((child.textContent ?? "").trim()) loose += this.run(child.textContent ?? "", {});
        return;
      }
      if (!(child instanceof HTMLElement)) return;
      const tag = child.tagName;
      if (["P", "H1", "H2", "H3", "BLOCKQUOTE", "UL", "OL", "LI", "TABLE", "HR"].includes(tag)) flush();
      if (tag === "P") out += this.paragraph(child, this.runs(child, {}));
      else if (tag === "H1" || tag === "H2" || tag === "H3") out += this.paragraph(child, this.runs(child, {}), [`<w:pStyle w:val="Heading${tag[1]}"/>`]);
      else if (tag === "BLOCKQUOTE") out += this.paragraph(child, this.runs(child, { i: true, color: "5C665F" }), ['<w:pStyle w:val="Quote"/>']);
      else if (tag === "HR") out += '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="C9BDAF"/></w:pBdr></w:pPr></w:p>';
      else if (tag === "UL" || tag === "OL") out += this.blocks(child, { list: tag === "UL" ? "ul" : "ol", depth: context.depth + (context.list ? 1 : 0) });
      else if (tag === "LI") {
        counter += 1;
        const marker = context.list === "ol" ? `${counter}.` : "•";
        const nested = Array.from(child.children).filter((item) => item.tagName === "UL" || item.tagName === "OL");
        const own = child.cloneNode(true) as HTMLElement;
        own.querySelectorAll(":scope > ul, :scope > ol").forEach((item) => item.remove());
        const indent = 360 + context.depth * 360;
        out += this.paragraph(child, this.run(`${marker}\t`, {}) + this.runs(own, {}), [`<w:tabs><w:tab w:val="left" w:pos="${indent}"/></w:tabs>`, `<w:ind w:left="${indent}" w:hanging="300"/>`]);
        nested.forEach((list) => {
          out += this.blocks(list, { list: list.tagName === "UL" ? "ul" : "ol", depth: context.depth + 1 });
        });
      } else if (tag === "TABLE") out += this.table(child as HTMLTableElement);
      else {
        /* Inline content outside a paragraph (maths, styled text): wrap it so
           the element itself, not just its children, is read. */
        const holder = child.ownerDocument.createElement("span");
        holder.appendChild(child.cloneNode(true));
        loose += this.runs(holder, {});
      }
    });
    flush();
    return out;
  }

  table(table: HTMLTableElement): string {
    const rows = Array.from(table.querySelectorAll("tr"));
    const columns = Math.max(1, ...rows.map((row) => Array.from(row.children).reduce((sum, cell) => sum + Number(cell.getAttribute("colspan") || 1), 0)));
    const width = Math.floor(9000 / columns);
    const border = '<w:top w:val="single" w:sz="4" w:color="D6CFC3"/><w:left w:val="single" w:sz="4" w:color="D6CFC3"/><w:bottom w:val="single" w:sz="4" w:color="D6CFC3"/><w:right w:val="single" w:sz="4" w:color="D6CFC3"/><w:insideH w:val="single" w:sz="4" w:color="D6CFC3"/><w:insideV w:val="single" w:sz="4" w:color="D6CFC3"/>';
    const body = rows
      .map((row) => {
        const cells = Array.from(row.children) as HTMLElement[];
        return `<w:tr>${cells
          .map((cell) => {
            const span = Number(cell.getAttribute("colspan") || 1);
            const head = cell.tagName === "TH";
            const content = this.blocks(cell) || this.paragraph(cell, this.runs(cell, head ? { b: true } : {}));
            const inner = head ? content.replace(/<w:r>(?!<w:rPr>)/g, "<w:r><w:rPr><w:b/></w:rPr>") : content;
            return `<w:tc><w:tcPr><w:tcW w:w="${width * span}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ""}${head ? '<w:shd w:val="clear" w:color="auto" w:fill="F4EFE8"/>' : ""}</w:tcPr>${inner || "<w:p/>"}</w:tc>`;
          })
          .join("")}</w:tr>`;
      })
      .join("");
    return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${border}</w:tblBorders><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${Array.from({ length: columns }, () => `<w:gridCol w:w="${width}"/>`).join("")}</w:tblGrid>${body}</w:tbl><w:p/>`;
  }
}

function startsWithTitle(html: string, title: string): boolean {
  const first = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html").body.firstElementChild;
  return Boolean(first && /^H[1-3]$/.test(first.tagName) && first.textContent?.trim().toLowerCase() === title.trim().toLowerCase());
}

function docxBlob(title: string, html: string): Blob {
  const parsed = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const writer = new DocxWriter();
  const body = writer.blocks(parsed.body) || "<w:p/>";
  const ns = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const heading = (level: number, size: number) =>
    `<w:style w:type="paragraph" w:styleId="Heading${level}"><w:name w:val="heading ${level}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="${level === 1 ? 360 : 240}" w:after="120"/><w:outlineLvl w:val="${level - 1}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr></w:style>`;
  return zip({
    "[Content_Types].xml":
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>',
    "_rels/.rels":
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>',
    "docProps/core.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xml(title)}</dc:title><dc:creator>Collabo</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`,
    "word/_rels/document.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${writer.relationships()}</Relationships>`,
    "word/styles.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${ns}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/><w:sz w:val="22"/><w:lang w:val="vi-VN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${heading(1, 36)}${heading(2, 28)}${heading(3, 24)}<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="A7B8A7"/></w:pBdr><w:ind w:left="360"/></w:pPr></w:style></w:styles>`,
    "word/document.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${ns}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1300" w:right="1300" w:bottom="1300" w:left="1300" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`,
  });
}

/* ------------------------------------------------------------------ */
/* Excel (.xlsx) and CSV                                               */
/* ------------------------------------------------------------------ */

/* Our sheet starts at row 1, the export adds a header row above it, so every
   A1 reference in a formula moves down by one. Quoted text is left alone. */
function shiftFormula(formula: string): string {
  return formula
    .slice(1)
    .split(/("(?:[^"]|"")*")/)
    .map((part, index) => (index % 2 ? part : part.replace(/\b([A-Z]{1,2})(\d{1,4})\b/g, (_, column: string, row: string) => `${column}${Number(row) + 1}`)))
    .join("");
}

function excelDate(value: string): number | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return Math.round((Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) - Date.UTC(1899, 11, 30)) / 86_400_000);
}

/** The same look as in the sheet: 1,200 ₫ or $1,200.50. */
function excelMoney(currency: string | undefined): string {
  const sample = moneyText(1, currency ?? DEFAULT_CURRENCY);
  const digits = currencyInfo(currency).decimals ? "#,##0.00" : "#,##0";
  return sample.split("1").map((part) => (part ? `"${part}"` : "")).join(digits).replace('" ', ' "');
}

function xlsxBlob(sheet: SheetData, title: string): Blob {
  const values = evaluateSheet(sheet.rows);
  const fonts: string[] = ['<font><sz val="11"/><name val="Arial"/></font>'];
  const fills: string[] = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
  const xfs: string[] = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
  const fontIndex = new Map<string, number>([[fonts[0], 0]]);
  const fillIndex = new Map<string, number>();
  const xfIndex = new Map<string, number>([[xfs[0], 0]]);
  const formats = { currency: 164, percent: 165, date: 166 } as const;

  function styleId(style: CellStyle | undefined, numFmt: number, header = false): number {
    if (!style && !numFmt && !header) return 0;
    const s = header ? { ...style, b: true, bg: style?.bg ?? "#f4efe8" } : style ?? {};
    const font = `<font>${s.b ? "<b/>" : ""}${s.i ? "<i/>" : ""}${s.s ? "<strike/>" : ""}${s.u ? "<u/>" : ""}<sz val="${s.size ? Math.round(s.size * 0.75) : 11}"/>${s.color ? `<color rgb="FF${s.color.slice(1).toUpperCase()}"/>` : ""}<name val="Arial"/></font>`;
    if (!fontIndex.has(font)) {
      fontIndex.set(font, fonts.length);
      fonts.push(font);
    }
    let fill = 0;
    if (s.bg) {
      const key = `<fill><patternFill patternType="solid"><fgColor rgb="FF${s.bg.slice(1).toUpperCase()}"/><bgColor indexed="64"/></patternFill></fill>`;
      if (!fillIndex.has(key)) {
        fillIndex.set(key, fills.length);
        fills.push(key);
      }
      fill = fillIndex.get(key)!;
    }
    const align = s.align || s.wrap ? `<alignment${s.align ? ` horizontal="${s.align}"` : ""}${s.wrap ? ' wrapText="1"' : ""} vertical="top"/>` : "";
    const xf = `<xf numFmtId="${numFmt}" fontId="${fontIndex.get(font)}" fillId="${fill}" borderId="0" xfId="0"${numFmt ? ' applyNumberFormat="1"' : ""} applyFont="1"${fill ? ' applyFill="1"' : ""}${align ? ' applyAlignment="1">' + align + "</xf>" : "/>"}`;
    if (!xfIndex.has(xf)) {
      xfIndex.set(xf, xfs.length);
      xfs.push(xf);
    }
    return xfIndex.get(xf)!;
  }

  const header = `<row r="1">${sheet.columns.map((column, c) => `<c r="${columnLetter(c)}1" t="inlineStr" s="${styleId(undefined, 0, true)}"><is><t xml:space="preserve">${xml(column.name)}</t></is></c>`).join("")}</row>`;
  const body = sheet.rows
    .map((cells, r) => {
      const out = cells
        .map((raw, c) => {
          const column = sheet.columns[c];
          const ref = `${columnLetter(c)}${r + 2}`;
          const style = sheet.styles?.[`${r}:${c}`];
          const evaluated = values[r]?.[c];
          const numFmt = column?.type === "currency" ? formats.currency : column?.type === "percent" ? formats.percent : column?.type === "date" ? formats.date : 0;
          const s = styleId(style, numFmt);
          const attr = s ? ` s="${s}"` : "";
          if (raw.startsWith("=")) {
            const value = evaluated?.value;
            const cached = evaluated?.error ? '<v>#VALUE!</v>' : typeof value === "number" ? `<v>${value}</v>` : `<v>${xml(String(value ?? ""))}</v>`;
            const type = evaluated?.error ? ' t="e"' : typeof value === "number" ? "" : ' t="str"';
            return `<c r="${ref}"${attr}${type}><f>${xml(shiftFormula(raw))}</f>${cached}</c>`;
          }
          if (raw === "") return s ? `<c r="${ref}"${attr}/>` : "";
          if (column?.type === "date") {
            const serial = excelDate(raw);
            if (serial !== null) return `<c r="${ref}"${attr}><v>${serial}</v></c>`;
          }
          const number = Number(raw.replace(/,/g, ""));
          if (raw.trim() !== "" && Number.isFinite(number) && /^-?[\d.,]+$/.test(raw.trim())) return `<c r="${ref}"${attr}><v>${number}</v></c>`;
          return `<c r="${ref}"${attr} t="inlineStr"><is><t xml:space="preserve">${xml(raw)}</t></is></c>`;
        })
        .join("");
      return `<row r="${r + 2}">${out}</row>`;
    })
    .join("");

  const cols = sheet.columns.map((column, c) => `<col min="${c + 1}" max="${c + 1}" width="${Math.max(8, Math.round(column.width / 7))}" customWidth="1"/>`).join("");
  const name = xml(title.replace(/[\\/?*[\]:]/g, " ").slice(0, 31).trim() || "Sheet1");
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="${xml(excelMoney(sheet.currency))}"/><numFmt numFmtId="165" formatCode="0.##&quot;%&quot;"/><numFmt numFmtId="166" formatCode="dd/mm/yyyy"/></numFmts><fonts count="${fonts.length}">${fonts.join("")}</fonts><fills count="${fills.length}">${fills.join("")}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

  return zip({
    "[Content_Types].xml":
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    "_rels/.rels":
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    "xl/_rels/workbook.xml.rels":
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    "xl/styles.xml": styles,
    "xl/worksheets/sheet1.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${cols}</cols><sheetData>${header}${body}</sheetData></worksheet>`,
  });
}

function csvBlob(sheet: SheetData): Blob {
  const values = evaluateSheet(sheet.rows);
  const cell = (value: string) => (/[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  const lines = [sheet.columns.map((column) => cell(column.name)).join(",")];
  sheet.rows.forEach((cells, r) => {
    if (!cells.some((value) => value !== "")) return;
    lines.push(cells.map((raw, c) => {
      const evaluated = values[r]?.[c];
      if (evaluated?.error) return "#ERROR";
      return cell(String(evaluated?.value ?? raw ?? ""));
    }).join(","));
  });
  /* The BOM makes Excel read Vietnamese letters correctly. */
  return new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
}

function htmlBlob(title: string, html: string): Blob {
  const page = `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><style>body{font-family:Arial,Helvetica,sans-serif;max-width:780px;margin:40px auto;padding:0 20px;color:#232b25;line-height:1.6}h1{font-size:28px}h2{font-size:21px}h3{font-size:17px}table{border-collapse:collapse;width:100%;margin:12px 0}th,td{border:1px solid #d6cfc3;padding:6px 10px;text-align:left;vertical-align:top}th{background:#f4efe8}blockquote{border-left:3px solid #a7b8a7;margin:12px 0;padding:2px 14px;color:#5c665f}.math-frac{display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;font-size:.9em}.math-frac>span:first-child{border-bottom:1px solid currentColor}.math-rad{border-top:1px solid currentColor}.math-index{font-size:.6em;vertical-align:.8em}</style></head><body>${startsWithTitle(html, title) ? "" : `<h1>${esc(title)}</h1>`}${html}</body></html>`;
  return new Blob([page], { type: "text/html;charset=utf-8" });
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export function exportFile(file: DocumentView, format: ExportFormat) {
  if (format === "pdf") {
    window.open(`/app/print/${file.id}?print=1`, "_blank", "noopener");
    return;
  }
  if (format === "xlsx" && file.sheet) return download(xlsxBlob(file.sheet, file.title), fileName(file.title, "xlsx"));
  if (format === "csv" && file.sheet) return download(csvBlob(file.sheet), fileName(file.title, "csv"));
  const html = file.contract ? contractHtml(file) : filledHtml(file);
  if (format === "docx") {
    /* Contracts, and docs that open with their own title, already have it. */
    const content = file.contract || startsWithTitle(html, file.title) ? html : `<h1>${esc(file.title)}</h1>${html}`;
    return download(docxBlob(file.title, content), fileName(file.title, "docx"));
  }
  if (format === "html") return download(htmlBlob(file.title, html), fileName(file.title, "html"));
  throw new Error("This format is not available for this file.");
}
