"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  Braces,
  ClipboardPaste,
  Columns3,
  Copy,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Radical,
  Redo2,
  RemoveFormatting,
  Rows3,
  Scissors,
  Strikethrough,
  Subscript,
  Superscript,
  Table2,
  Trash2,
  Underline,
  Undo2,
} from "lucide-react";
import { Modal } from "@/components/campaigns/controls";
import { ContextMenu, modKey, useMenu, type MenuEntry } from "@/components/files/context-menu";
import { DOC_FONTS, DOC_SIZES, sanitizeHtml } from "@/components/files/shared";
import { FILLS, PALETTE } from "@/lib/doc-types";

type Field = { id: string; label: string; value: string };

const BLOCKS = [
  { value: "p", label: "Normal text" },
  { value: "h1", label: "Title" },
  { value: "h2", label: "Heading" },
  { value: "h3", label: "Subheading" },
];

/* Symbols most often needed in briefs, rate cards and contracts. */
const SYMBOLS = [
  { text: "±", title: "Plus or minus" },
  { text: "×", title: "Times" },
  { text: "÷", title: "Divided by" },
  { text: "≠", title: "Not equal" },
  { text: "≈", title: "About" },
  { text: "≤", title: "Less or equal" },
  { text: "≥", title: "Greater or equal" },
  { text: "∞", title: "Infinity" },
  { text: "π", title: "Pi" },
  { text: "Σ", title: "Sum" },
  { text: "∫", title: "Integral" },
  { text: "Δ", title: "Delta" },
  { text: "°", title: "Degree" },
  { text: "‰", title: "Per mille" },
  { text: "→", title: "Arrow" },
  { text: "⇒", title: "Implies" },
  { text: "²", title: "Squared" },
  { text: "³", title: "Cubed" },
  { text: "½", title: "One half" },
  { text: "¼", title: "One quarter" },
  { text: "¾", title: "Three quarters" },
  { text: "α", title: "Alpha" },
  { text: "β", title: "Beta" },
  { text: "µ", title: "Micro" },
];

function Tool({ label, onClick, pressed, icon, disabled }: { label: string; onClick: (event: React.MouseEvent<HTMLButtonElement>) => void; pressed?: boolean; icon: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      className="tool-btn"
      title={label}
      aria-label={label}
      aria-pressed={pressed === undefined ? undefined : pressed}
      data-active={pressed ? "true" : undefined}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {icon}
    </button>
  );
}

/** Serialises the editor, leaving smart fields empty so they always show live values. */
function serialise(root: HTMLElement): string {
  const clone = root.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("span[data-field]").forEach((span) => {
    span.textContent = "";
  });
  return clone.innerHTML;
}

function fillFields(root: HTMLElement, fields: Field[]) {
  const values = new Map(fields.map((field) => [field.id, field.value]));
  root.querySelectorAll<HTMLSpanElement>("span[data-field]").forEach((span) => {
    span.setAttribute("contenteditable", "false");
    const value = values.get(span.dataset.field ?? "") ?? "—";
    if (span.textContent !== value) span.textContent = value;
    span.title = fields.find((field) => field.id === span.dataset.field)?.label ?? "";
  });
}

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function RichEditor({
  html,
  version,
  readOnly,
  onChange,
  fields = [],
  placeholder = "Start writing…",
}: {
  html: string;
  /** Bump to replace the content (e.g. someone else saved). */
  version: number;
  readOnly: boolean;
  onChange: (html: string) => void;
  fields?: Field[];
  placeholder?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const fieldsRef = useRef(fields);
  const [active, setActive] = useState<Record<string, boolean>>({});
  const [block, setBlock] = useState("p");
  const [font, setFont] = useState("");
  const [size, setSize] = useState("3");
  const [inTable, setInTable] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("https://");
  const [fieldMenu, setFieldMenu] = useState(false);
  const [words, setWords] = useState(0);
  const savedRange = useRef<Range | null>(null);
  const { menu, close: closeMenu, fromEvent, fromButton, openAt } = useMenu();

  useEffect(() => {
    fieldsRef.current = fields;
    if (ref.current) fillFields(ref.current, fields);
  }, [fields]);

  /* Load or replace the content. Typing never comes through here. */
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    root.innerHTML = sanitizeHtml(html) || "<p><br></p>";
    fillFields(root, fieldsRef.current);
    setWords((root.innerText.match(/\S+/g) ?? []).length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  const emit = useCallback(() => {
    const root = ref.current;
    if (!root) return;
    setWords((root.innerText.match(/\S+/g) ?? []).length);
    onChange(serialise(root));
  }, [onChange]);

  const refreshState = useCallback(() => {
    const root = ref.current;
    const selection = window.getSelection();
    if (!root || !selection?.rangeCount || !root.contains(selection.anchorNode)) return;
    const query = (command: string) => {
      try {
        return document.queryCommandState(command);
      } catch {
        return false;
      }
    };
    setActive({
      bold: query("bold"),
      italic: query("italic"),
      underline: query("underline"),
      strike: query("strikeThrough"),
      sup: query("superscript"),
      sub: query("subscript"),
      ul: query("insertUnorderedList"),
      ol: query("insertOrderedList"),
      left: query("justifyLeft"),
      center: query("justifyCenter"),
      right: query("justifyRight"),
      justify: query("justifyFull"),
    });
    let node: Node | null = selection.anchorNode;
    let found = "p";
    let table = false;
    let family = "";
    let fontSize = "";
    while (node && node !== root) {
      if (node instanceof HTMLElement) {
        const tag = node.tagName.toLowerCase();
        if (["h1", "h2", "h3"].includes(tag) && found === "p") found = tag;
        if (tag === "td" || tag === "th") table = true;
        if (!family && node.style.fontFamily) family = node.style.fontFamily.split(",")[0].replace(/["']/g, "").trim();
        const cssSize = node.style.fontSize;
        if (!fontSize && cssSize) fontSize = DOC_SIZES.find((item) => item.css === cssSize)?.level ?? "";
      }
      node = node.parentNode;
    }
    setBlock(found);
    setInTable(table);
    setFont(DOC_FONTS.some((item) => item.value === family) ? family : "");
    setSize(fontSize || "3");
  }, []);

  useEffect(() => {
    document.addEventListener("selectionchange", refreshState);
    return () => document.removeEventListener("selectionchange", refreshState);
  }, [refreshState]);

  function run(command: string, value?: string, css = false) {
    if (readOnly) return;
    ref.current?.focus();
    try {
      document.execCommand("styleWithCSS", false, css ? "true" : "false");
      document.execCommand(command, false, value);
    } catch {
      /* Older browsers: ignore. */
    }
    refreshState();
    emit();
  }

  function rememberSelection() {
    const selection = window.getSelection();
    savedRange.current = selection?.rangeCount && ref.current?.contains(selection.anchorNode) ? selection.getRangeAt(0).cloneRange() : null;
  }

  function restoreSelection() {
    const selection = window.getSelection();
    if (savedRange.current && selection) {
      selection.removeAllRanges();
      selection.addRange(savedRange.current);
    }
  }

  function selectedText() {
    const selection = window.getSelection();
    return selection && ref.current?.contains(selection.anchorNode) ? selection.toString() : "";
  }

  function insertLink() {
    const url = linkUrl.trim();
    if (!/^(https?:\/\/|mailto:)[^\s]+$/i.test(url) || url === "https://") {
      toast.error("Enter a full link that starts with https:// or mailto:");
      return;
    }
    setLinkOpen(false);
    ref.current?.focus();
    restoreSelection();
    const selection = window.getSelection();
    if (selection && selection.isCollapsed) {
      run("insertHTML", `<a href="${url.replace(/"/g, "&quot;")}">${escapeHtml(url)}</a>`);
    } else {
      run("createLink", url);
    }
  }

  function openLink() {
    rememberSelection();
    setLinkUrl("https://");
    setLinkOpen(true);
  }

  function insertField(id: string) {
    setFieldMenu(false);
    ref.current?.focus();
    restoreSelection();
    run("insertHTML", `<span data-field="${id}" contenteditable="false"></span>&nbsp;`);
    if (ref.current) fillFields(ref.current, fieldsRef.current);
    emit();
  }

  /* ---------------- Maths ---------------- */

  /* insertHTML loses the classes of nested spans in Chrome, so maths is
     placed with the Range API, then the first box is selected for typing. */
  function placeMath(html: string) {
    const editor = ref.current;
    if (!editor) return;
    editor.focus();
    const selection = window.getSelection();
    let range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    if (!range || !editor.contains(range.commonAncestorContainer)) {
      range = document.createRange();
      range.selectNodeContents(editor.lastElementChild ?? editor);
      range.collapse(false);
    }
    const template = document.createElement("template");
    template.innerHTML = html;
    const math = template.content.firstElementChild;
    range.deleteContents();
    range.insertNode(template.content);
    const box = math?.querySelector(".math-num, .math-rad");
    if (box && selection) {
      const next = document.createRange();
      next.selectNodeContents(box);
      selection.removeAllRanges();
      selection.addRange(next);
    }
    refreshState();
    emit();
  }

  function insertMath(kind: "fraction" | "sqrt" | "cbrt" | "nroot") {
    const picked = escapeHtml(selectedText());
    const after = "&#8203;";
    if (kind === "fraction") {
      const [top, bottom] = picked.includes("/") ? picked.split("/", 2) : [picked || "a", "b"];
      placeMath(`<span class="math-frac"><span class="math-num">${top.trim()}</span><span class="math-den">${bottom.trim()}</span></span>${after}`);
      return;
    }
    const index = kind === "cbrt" ? "3" : kind === "nroot" ? "n" : "";
    placeMath(`<span class="math-sqrt">${index ? `<span class="math-index">${index}</span>` : ""}<span class="math-sign">√</span><span class="math-rad">${picked || "x"}</span></span>${after}`);
  }

  /** Tab moves numerator → denominator → out of the maths. */
  function tabThroughMath(): boolean {
    const selection = window.getSelection();
    const node = selection?.anchorNode;
    const element = node instanceof Element ? node : node?.parentElement;
    const box = element?.closest(".math-num, .math-den, .math-rad, .math-index");
    const math = box?.closest(".math-frac, .math-sqrt");
    if (!box || !math || !selection) return false;
    const next = document.createRange();
    if (box.classList.contains("math-num") || box.classList.contains("math-index")) {
      const following = math.querySelector(box.classList.contains("math-num") ? ".math-den" : ".math-rad");
      if (following) next.selectNodeContents(following);
    } else {
      const after = math.nextSibling;
      if (after && after.nodeType === Node.TEXT_NODE) next.setStart(after, Math.min(1, after.textContent?.length ?? 0));
      else next.setStartAfter(math);
      next.collapse(true);
    }
    selection.removeAllRanges();
    selection.addRange(next);
    return true;
  }

  function mathItems(): MenuEntry[] {
    return [
      { label: "Fraction  a⁄b", icon: <span className="text-[11px] font-semibold">a/b</span>, onSelect: () => insertMath("fraction") },
      { label: "Square root  √x", icon: <Radical className="h-3.5 w-3.5" />, onSelect: () => insertMath("sqrt") },
      { label: "Cube root  ∛x", icon: <span className="text-[12px]">∛</span>, onSelect: () => insertMath("cbrt") },
      { label: "n-th root  ⁿ√x", icon: <span className="text-[12px]">ⁿ√</span>, onSelect: () => insertMath("nroot") },
      { label: "Power  x²", icon: <Superscript className="h-3.5 w-3.5" />, shortcut: `${modKey()}.`, onSelect: () => run("superscript") },
      { label: "Index  xₙ", icon: <Subscript className="h-3.5 w-3.5" />, shortcut: `${modKey()},`, onSelect: () => run("subscript") },
      "divider",
      { chips: SYMBOLS, label: "Symbols", onPick: (text: string) => run("insertText", text) },
    ];
  }

  /* ---------------- Tables ---------------- */

  function currentCell(): HTMLTableCellElement | null {
    let node: Node | null = window.getSelection()?.anchorNode ?? null;
    while (node && node !== ref.current) {
      if (node instanceof HTMLTableCellElement) return node;
      node = node.parentNode;
    }
    return null;
  }

  function tableAction(action: "row-above" | "row" | "column-left" | "column" | "delete-row" | "delete-column" | "delete-table") {
    const cell = currentCell();
    if (!cell || readOnly) return;
    const row = cell.parentElement as HTMLTableRowElement;
    const table = row.closest("table");
    if (!table) return;
    const index = cell.cellIndex;
    if (action === "row" || action === "row-above") {
      const next = row.cloneNode(true) as HTMLTableRowElement;
      next.querySelectorAll("td,th").forEach((item) => {
        const td = document.createElement("td");
        td.innerHTML = "<br>";
        item.replaceWith(td);
      });
      if (action === "row") row.after(next);
      else row.before(next);
    } else if (action === "column" || action === "column-left") {
      table.querySelectorAll("tr").forEach((tr) => {
        const reference = tr.children[index];
        const tag = reference?.tagName === "TH" ? "th" : "td";
        const td = document.createElement(tag);
        td.innerHTML = "<br>";
        if (!reference) tr.appendChild(td);
        else if (action === "column") reference.after(td);
        else reference.before(td);
      });
    } else if (action === "delete-row") {
      if (table.querySelectorAll("tr").length <= 1) table.remove();
      else row.remove();
    } else if (action === "delete-column") {
      const rows = Array.from(table.querySelectorAll("tr"));
      if ((rows[0]?.children.length ?? 0) <= 1) table.remove();
      else rows.forEach((tr) => tr.children[index]?.remove());
    } else {
      table.remove();
    }
    emit();
    refreshState();
  }

  /* ---------------- Clipboard ---------------- */

  function onPaste(event: React.ClipboardEvent<HTMLDivElement>) {
    if (readOnly) return;
    event.preventDefault();
    const pasted = event.clipboardData.getData("text/html");
    const text = event.clipboardData.getData("text/plain");
    if (pasted) document.execCommand("insertHTML", false, sanitizeHtml(pasted));
    else document.execCommand("insertText", false, text);
    emit();
  }

  function clipboard(command: "cut" | "copy") {
    ref.current?.focus();
    let ok = false;
    try {
      ok = document.execCommand(command);
    } catch {
      ok = false;
    }
    if (!ok) toast.info(`Press ${modKey()}${command === "cut" ? "X" : "C"} to ${command}.`);
    else if (command === "cut") emit();
  }

  async function pasteFromMenu(plain: boolean) {
    ref.current?.focus();
    try {
      if (!plain && "read" in navigator.clipboard) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          if (item.types.includes("text/html")) {
            const pasted = await (await item.getType("text/html")).text();
            run("insertHTML", sanitizeHtml(pasted));
            return;
          }
        }
      }
      run("insertText", await navigator.clipboard.readText());
    } catch {
      toast.info(`Press ${modKey()}V to paste.`);
    }
  }

  function contextItems(): MenuEntry[] {
    const k = modKey();
    if (readOnly) return [{ label: "Copy", icon: <Copy className="h-3.5 w-3.5" />, shortcut: `${k}C`, onSelect: () => clipboard("copy") }];
    const hasSelection = Boolean(selectedText());
    const items: MenuEntry[] = [
      { label: "Cut", icon: <Scissors className="h-3.5 w-3.5" />, shortcut: `${k}X`, disabled: !hasSelection, onSelect: () => clipboard("cut") },
      { label: "Copy", icon: <Copy className="h-3.5 w-3.5" />, shortcut: `${k}C`, disabled: !hasSelection, onSelect: () => clipboard("copy") },
      { label: "Paste", icon: <ClipboardPaste className="h-3.5 w-3.5" />, shortcut: `${k}V`, onSelect: () => void pasteFromMenu(false) },
      { label: "Paste as plain text", icon: <ClipboardPaste className="h-3.5 w-3.5" />, shortcut: `${k}⇧V`, onSelect: () => void pasteFromMenu(true) },
      "divider",
      { label: "Bold", icon: <Bold className="h-3.5 w-3.5" />, shortcut: `${k}B`, checked: active.bold, onSelect: () => run("bold") },
      { label: "Italic", icon: <Italic className="h-3.5 w-3.5" />, shortcut: `${k}I`, checked: active.italic, onSelect: () => run("italic") },
      { label: "Underline", icon: <Underline className="h-3.5 w-3.5" />, shortcut: `${k}U`, checked: active.underline, onSelect: () => run("underline") },
      { swatches: PALETTE, label: "Text colour", onPick: (color: string | null) => run("foreColor", color ?? "#232b25", true) },
      { swatches: FILLS, label: "Highlight", onPick: (color: string | null) => run("hiliteColor", color ?? "transparent", true) },
      { label: "Link…", icon: <Link2 className="h-3.5 w-3.5" />, shortcut: `${k}K`, onSelect: openLink },
      { label: "Clear formatting", icon: <RemoveFormatting className="h-3.5 w-3.5" />, onSelect: () => run("removeFormat") },
    ];
    if (inTable) {
      items.push(
        "divider",
        { heading: "Table" },
        { label: "Insert row above", icon: <Rows3 className="h-3.5 w-3.5" />, onSelect: () => tableAction("row-above") },
        { label: "Insert row below", icon: <Rows3 className="h-3.5 w-3.5" />, onSelect: () => tableAction("row") },
        { label: "Insert column left", icon: <Columns3 className="h-3.5 w-3.5" />, onSelect: () => tableAction("column-left") },
        { label: "Insert column right", icon: <Columns3 className="h-3.5 w-3.5" />, onSelect: () => tableAction("column") },
        { label: "Delete row", icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onSelect: () => tableAction("delete-row") },
        { label: "Delete column", icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onSelect: () => tableAction("delete-column") },
        { label: "Delete table", icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onSelect: () => tableAction("delete-table") },
      );
    } else {
      items.push("divider", { label: "Insert table", icon: <Table2 className="h-3.5 w-3.5" />, onSelect: insertTable }, { label: "Insert maths…", icon: <Radical className="h-3.5 w-3.5" />, onSelect: () => openMathAtCaret() });
    }
    return items;
  }

  function openMathAtCaret() {
    const rect = window.getSelection()?.rangeCount ? window.getSelection()!.getRangeAt(0).getBoundingClientRect() : null;
    if (rect) setTimeout(() => openAt(rect.left, rect.bottom + 6, mathItems()), 0);
  }

  function insertTable() {
    run("insertHTML", `<table><tbody><tr><th><br></th><th><br></th><th><br></th></tr><tr><td><br></td><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td><td><br></td></tr></tbody></table><p><br></p>`);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const mod = event.metaKey || event.ctrlKey;
    if (event.key === "Tab" && !event.shiftKey && !mod && !readOnly && tabThroughMath()) {
      event.preventDefault();
      return;
    }
    if (!mod || readOnly) return;
    if (event.key.toLowerCase() === "k") {
      event.preventDefault();
      openLink();
    } else if (event.key === ".") {
      event.preventDefault();
      run("superscript");
    } else if (event.key === ",") {
      event.preventDefault();
      run("subscript");
    } else if (event.shiftKey && event.key.toLowerCase() === "v") {
      event.preventDefault();
      void pasteFromMenu(true);
    }
  }

  return (
    <div className="flex min-h-0 flex-col">
      {!readOnly ? (
        <div className="no-print file-toolbar">
          <div className="doc-toolbar">
            <Tool label={`Undo (${modKey()}Z)`} onClick={() => run("undo")} icon={<Undo2 className="h-4 w-4" />} />
            <Tool label={`Redo (${modKey()}Y)`} onClick={() => run("redo")} icon={<Redo2 className="h-4 w-4" />} />
            <span className="tool-sep" />
            <select className="tool-select w-[112px]" value={block} aria-label="Text style" onChange={(event) => run("formatBlock", `<${event.target.value}>`)}>
              {BLOCKS.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
            <select
              className="tool-select w-[122px]"
              value={font}
              aria-label="Font"
              style={{ fontFamily: font || undefined }}
              onMouseDown={rememberSelection}
              onChange={(event) => {
                restoreSelection();
                setFont(event.target.value);
                if (event.target.value) run("fontName", event.target.value, true);
                else run("removeFormat");
              }}
            >
              {DOC_FONTS.map((item) => (
                <option key={item.label} value={item.value} style={{ fontFamily: item.value || undefined }}>{item.label}</option>
              ))}
            </select>
            <select
              className="tool-select w-[58px]"
              value={size}
              aria-label="Font size"
              onMouseDown={rememberSelection}
              onChange={(event) => {
                restoreSelection();
                setSize(event.target.value);
                run("fontSize", event.target.value, true);
              }}
            >
              {DOC_SIZES.map((item) => (
                <option key={item.level} value={item.level}>{item.label}</option>
              ))}
            </select>
            <span className="tool-sep" />
            <Tool label={`Bold (${modKey()}B)`} pressed={active.bold} onClick={() => run("bold")} icon={<Bold className="h-4 w-4" />} />
            <Tool label={`Italic (${modKey()}I)`} pressed={active.italic} onClick={() => run("italic")} icon={<Italic className="h-4 w-4" />} />
            <Tool label={`Underline (${modKey()}U)`} pressed={active.underline} onClick={() => run("underline")} icon={<Underline className="h-4 w-4" />} />
            <Tool label="Strikethrough" pressed={active.strike} onClick={() => run("strikeThrough")} icon={<Strikethrough className="h-4 w-4" />} />
            <Tool
              label="Text colour"
              onClick={(event) => fromButton(event.currentTarget, [{ swatches: PALETTE, label: "Text colour", onPick: (color: string | null) => run("foreColor", color ?? "#232b25", true) }])}
              icon={<Baseline className="h-4 w-4" />}
            />
            <Tool
              label="Highlight"
              onClick={(event) => fromButton(event.currentTarget, [{ swatches: FILLS, label: "Highlight", onPick: (color: string | null) => run("hiliteColor", color ?? "transparent", true) }])}
              icon={<Highlighter className="h-4 w-4" />}
            />
            <span className="tool-sep" />
            <Tool label="Align left" pressed={active.left} onClick={() => run("justifyLeft")} icon={<AlignLeft className="h-4 w-4" />} />
            <Tool label="Align center" pressed={active.center} onClick={() => run("justifyCenter")} icon={<AlignCenter className="h-4 w-4" />} />
            <Tool label="Align right" pressed={active.right} onClick={() => run("justifyRight")} icon={<AlignRight className="h-4 w-4" />} />
            <Tool label="Justify" pressed={active.justify} onClick={() => run("justifyFull")} icon={<AlignJustify className="h-4 w-4" />} />
            <span className="tool-sep" />
            <Tool label="Bulleted list" pressed={active.ul} onClick={() => run("insertUnorderedList")} icon={<List className="h-4 w-4" />} />
            <Tool label="Numbered list" pressed={active.ol} onClick={() => run("insertOrderedList")} icon={<ListOrdered className="h-4 w-4" />} />
            <Tool label="Quote" onClick={() => run("formatBlock", "<blockquote>")} icon={<Quote className="h-4 w-4" />} />
            <span className="tool-sep" />
            <Tool label={`Superscript, power (${modKey()}.)`} pressed={active.sup} onClick={() => run("superscript")} icon={<Superscript className="h-4 w-4" />} />
            <Tool label={`Subscript (${modKey()},)`} pressed={active.sub} onClick={() => run("subscript")} icon={<Subscript className="h-4 w-4" />} />
            <Tool label="Maths: fractions, roots, symbols" onClick={(event) => fromButton(event.currentTarget, mathItems())} icon={<Radical className="h-4 w-4" />} />
            <span className="tool-sep" />
            <Tool label={`Link (${modKey()}K)`} onClick={openLink} icon={<Link2 className="h-4 w-4" />} />
            <Tool label="Table" onClick={insertTable} icon={<Table2 className="h-4 w-4" />} />
            <Tool label="Divider" onClick={() => run("insertHorizontalRule")} icon={<Minus className="h-4 w-4" />} />
            <Tool label="Clear formatting" onClick={() => run("removeFormat")} icon={<RemoveFormatting className="h-4 w-4" />} />
            {fields.length ? (
              <>
                <span className="tool-sep" />
                <button
                  type="button"
                  className="tool-btn gap-1.5 !px-2.5 font-medium text-[#9a5b13]"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    rememberSelection();
                  }}
                  onClick={() => setFieldMenu((open) => !open)}
                  aria-expanded={fieldMenu}
                  title="Insert a value from the Terms tab. It updates by itself."
                >
                  <span className="flex items-center gap-1.5"><Braces className="h-4 w-4" /> Insert field</span>
                </button>
              </>
            ) : null}
          </div>
          {fieldMenu ? (
            <div className="mt-1 flex flex-wrap gap-1.5 border-t border-line px-1 pb-0.5 pt-2">
              {fields.map((field) => (
                <button
                  key={field.id}
                  type="button"
                  className="rounded-full border border-line bg-cream px-2.5 py-1 text-[12px] text-ink-soft transition-colors hover:border-moss hover:text-sage-dark"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => insertField(field.id)}
                >
                  {field.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
        <div
          ref={ref}
          className="doc-paper mx-auto min-h-[62vh] max-w-[820px]"
          contentEditable={!readOnly}
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Document"
          data-placeholder={placeholder}
          spellCheck
          onInput={emit}
          onPaste={onPaste}
          onKeyDown={onKeyDown}
          onKeyUp={refreshState}
          onMouseUp={refreshState}
          onContextMenu={(event) => {
            refreshState();
            fromEvent(event, contextItems());
          }}
        />
      </div>
      <p className="no-print px-4 pb-3 text-right text-[11.5px] text-ink-faint sm:px-8">{words} words · right-click for more</p>

      <ContextMenu menu={menu} onClose={closeMenu} />

      <Modal
        open={linkOpen}
        onClose={() => setLinkOpen(false)}
        title="Add a link"
        size="sm"
        icon={<Link2 className="h-[18px] w-[18px]" />}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setLinkOpen(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={insertLink}>Add link</button>
          </>
        }
      >
        <label className="block">
          <span className="field-label">Link</span>
          <input
            className="field"
            value={linkUrl}
            onChange={(event) => setLinkUrl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                insertLink();
              }
            }}
            inputMode="url"
            autoFocus
          />
        </label>
      </Modal>
    </div>
  );
}
