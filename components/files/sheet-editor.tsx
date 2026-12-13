"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownAZ,
  ArrowUpAZ,
  Baseline,
  Bold,
  ChevronDown,
  ClipboardPaste,
  Columns3,
  Copy,
  Eraser,
  Italic,
  PaintBucket,
  Pin,
  Plus,
  Redo2,
  RemoveFormatting,
  Rows3,
  Scissors,
  Settings2,
  Sigma,
  Strikethrough,
  Trash2,
  Underline,
  Undo2,
  WrapText,
} from "lucide-react";
import { Modal } from "@/components/campaigns/controls";
import { PlatformIcon } from "@/components/platform-icon";
import { BRAND_LOGOS } from "@/components/platform-logos";
import { ContextMenu, modKey, useMenu, type MenuEntry } from "@/components/files/context-menu";
import {
  COLUMN_TYPES,
  DEFAULT_STATUS_OPTIONS,
  DOC_LIMITS,
  FILLS,
  PALETTE,
  SHEET_FONT_SIZES,
  cleanCellStyle,
  newId,
  remapStyles,
  type CellStyle,
  type ColumnType,
  type SheetColumn,
  type SheetData,
} from "@/lib/doc-types";
import { DEFAULT_CURRENCY, exampleAmount, moneyText } from "@/lib/money";
import { columnLetter, evaluateSheet, type Evaluated } from "@/lib/sheet-formula";

const NUMERIC: ColumnType[] = ["number", "currency", "percent"];
const HISTORY = 60;

function formatValue(cell: Evaluated, column: SheetColumn, currency: string): string {
  if (cell.error) return "#ERROR";
  const value = cell.value;
  if (value === null || value === "") return "";
  if (typeof value === "number") {
    if (column.type === "currency") return moneyText(value, currency);
    if (column.type === "percent") return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value)}%`;
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 }).format(value);
  }
  if (column.type === "date" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }
  return value;
}

function cellCss(style: CellStyle | undefined): React.CSSProperties | undefined {
  if (!style) return undefined;
  return {
    fontWeight: style.b ? 700 : undefined,
    fontStyle: style.i ? "italic" : undefined,
    textDecoration: [style.u ? "underline" : "", style.s ? "line-through" : ""].filter(Boolean).join(" ") || undefined,
    ["--cell-color" as string]: style.color,
    ["--cell-fill" as string]: style.bg,
    textAlign: style.align,
    fontSize: style.size,
  };
}

/* Common words keep one meaning everywhere; any other option takes the next colour. */
const OPTION_MEANING: [RegExp, string][] = [
  [/late|overdue|reject|cancel|declin/i, "rose"],
  [/\bnot\b|to do|draft|passed/i, "slate"],
  [/paid|approved|done|booked|complete/i, "green"],
  [/posted|published|live$/i, "teal"],
  [/progress|contacted|invoiced/i, "blue"],
  [/wait|pending|review|negotiat/i, "amber"],
];
const OPTION_TONES = ["violet", "blue", "amber", "teal", "rose", "green", "orange", "slate"];

function optionTone(option: string, options: string[]): string {
  const known = OPTION_MEANING.find(([pattern]) => pattern.test(option));
  return known ? known[1] : OPTION_TONES[Math.max(0, options.indexOf(option)) % OPTION_TONES.length];
}

/** One choice, drawn the same way in the cell and in its menu. Platforms show their logo. */
function OptionPill({ option, options }: { option: string; options: string[] }) {
  const platform = option in BRAND_LOGOS;
  return (
    <span className="option-pill" data-tone={platform ? "plain" : optionTone(option, options)}>
      {platform ? <PlatformIcon platform={option} className="!h-[18px] !w-[18px] !rounded-[5px] !shadow-none !ring-0" /> : <span className="option-dot" aria-hidden />}
      <span className="truncate">{option}</span>
    </span>
  );
}

type Point = { r: number; c: number };

function Tool({ label, onClick, pressed, icon, disabled }: { label: string; onClick: () => void; pressed?: boolean; icon: React.ReactNode; disabled?: boolean }) {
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

export function SheetEditor({ sheet, readOnly, onChange }: { sheet: SheetData; readOnly: boolean; onChange: (next: SheetData) => void }) {
  const currency = sheet.currency ?? DEFAULT_CURRENCY;
  const [anchor, setAnchor] = useState<Point>({ r: 0, c: 0 });
  const [sel, setSel] = useState<Point>({ r: 0, c: 0 });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [columnEdit, setColumnEdit] = useState<{ index: number; name: string; type: ColumnType; options: string } | null>(null);
  const [history, setHistory] = useState({ undo: 0, redo: 0 });
  const gridRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dragging = useRef(false);
  const pressedFocused = useRef(false);
  const past = useRef<SheetData[]>([]);
  const future = useRef<SheetData[]>([]);
  const { menu, close: closeMenu, fromEvent, fromButton, openAt } = useMenu();

  const evaluated = useMemo(() => evaluateSheet(sheet.rows), [sheet.rows]);
  const columns = sheet.columns;
  const rowCount = sheet.rows.length;
  const clampPoint = useCallback(
    (point: Point): Point => ({ r: Math.max(0, Math.min(rowCount - 1, point.r)), c: Math.max(0, Math.min(columns.length - 1, point.c)) }),
    [rowCount, columns.length],
  );
  const { r, c } = clampPoint(sel);
  const a = clampPoint(anchor);
  const top = Math.min(a.r, r);
  const bottom = Math.max(a.r, r);
  const left = Math.min(a.c, c);
  const right = Math.max(a.c, c);
  const multi = top !== bottom || left !== right;
  const raw = sheet.rows[r]?.[c] ?? "";
  const styleAt = (row: number, column: number) => sheet.styles?.[`${row}:${column}`];
  const current = styleAt(r, c) ?? {};

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  useEffect(() => {
    const stop = () => {
      dragging.current = false;
    };
    window.addEventListener("pointerup", stop);
    return () => window.removeEventListener("pointerup", stop);
  }, []);

  /* Every change goes through here so it can be undone. */
  function update(next: Partial<SheetData>) {
    if (readOnly) return;
    past.current = [...past.current.slice(-HISTORY + 1), sheet];
    future.current = [];
    setHistory({ undo: past.current.length, redo: future.current.length });
    onChange({ ...sheet, ...next });
  }

  function undo() {
    const previous = past.current.pop();
    if (!previous || readOnly) return;
    future.current.push(sheet);
    setHistory({ undo: past.current.length, redo: future.current.length });
    onChange(previous);
  }

  function redo() {
    const next = future.current.pop();
    if (!next || readOnly) return;
    past.current.push(sheet);
    setHistory({ undo: past.current.length, redo: future.current.length });
    onChange(next);
  }

  function select(point: Point, extend = false) {
    const next = clampPoint(point);
    setSel(next);
    if (!extend) setAnchor(next);
  }

  function setCell(row: number, column: number, value: string) {
    if (readOnly) return;
    const rows = sheet.rows.map((cells) => cells.slice());
    while (rows.length <= row) rows.push(columns.map(() => ""));
    rows[row][column] = value.slice(0, DOC_LIMITS.cell);
    update({ rows });
  }

  function startEdit(initial?: string) {
    if (readOnly) return;
    if (columns[c]?.type === "status") return openOptions(r, c);
    setAnchor({ r, c });
    setDraft(initial ?? raw);
    setEditing(true);
  }

  /** The choices of a status cell, opened right under it. */
  function openOptions(row: number, index: number) {
    const item = columns[index];
    const cell = gridRef.current?.querySelector<HTMLElement>(`td[data-cell="${row}:${index}"]`);
    if (readOnly || !item || !cell) return;
    select({ r: row, c: index });
    const options = item.options.length ? item.options : DEFAULT_STATUS_OPTIONS;
    const value = sheet.rows[row]?.[index] ?? "";
    const pick = (next: string) => {
      if (next !== value) setCell(row, index, next);
      gridRef.current?.focus();
    };
    const rect = cell.getBoundingClientRect();
    openAt(rect.left, rect.bottom + 4, [
      { heading: item.name },
      ...options.map((option) => ({ label: option, content: <OptionPill option={option} options={options} />, checked: option === value, onSelect: () => pick(option) })),
      "divider",
      { label: "Clear", icon: <Eraser className="h-3.5 w-3.5" />, disabled: !value, onSelect: () => pick("") },
      { label: "Edit options…", icon: <Settings2 className="h-3.5 w-3.5" />, onSelect: () => editColumn(index) },
    ]);
  }

  function commit(move: "down" | "right" | "none" = "none") {
    if (editing && draft !== raw) setCell(r, c, draft);
    setEditing(false);
    if (move === "down") select({ r: r + 1, c });
    if (move === "right") select({ r, c: c + 1 });
    gridRef.current?.focus();
  }

  /* ---------------- Range helpers ---------------- */

  function eachCell(fn: (row: number, column: number) => void) {
    for (let row = top; row <= bottom; row += 1) for (let column = left; column <= right; column += 1) fn(row, column);
  }

  function rangeText(): string {
    const lines: string[] = [];
    for (let row = top; row <= bottom; row += 1) lines.push((sheet.rows[row] ?? []).slice(left, right + 1).join("\t"));
    return lines.join("\n");
  }

  function clearRange() {
    const rows = sheet.rows.map((cells) => cells.slice());
    eachCell((row, column) => {
      rows[row][column] = "";
    });
    update({ rows });
  }

  async function copyRange(cut = false) {
    try {
      await navigator.clipboard.writeText(rangeText());
      if (cut && !readOnly) clearRange();
      toast.info(cut ? "Cut. Paste it anywhere." : multi ? "Cells copied." : "Cell copied.", { autoClose: 1200 });
    } catch {
      toast.error("Your browser blocked the clipboard. Use Ctrl+C instead.");
    }
  }

  function pasteText(text: string) {
    if (readOnly || !text) return;
    const lines = text.replace(/\r/g, "").replace(/\n$/, "").split("\n").map((line) => line.split("\t"));
    const rows = sheet.rows.map((cells) => cells.slice());
    let skipped = false;
    lines.forEach((cells, i) => {
      const row = top + i;
      if (row >= DOC_LIMITS.rows) {
        skipped = true;
        return;
      }
      while (rows.length <= row) rows.push(columns.map(() => ""));
      cells.forEach((value, j) => {
        const column = left + j;
        if (column < columns.length) rows[row][column] = value.slice(0, DOC_LIMITS.cell);
        else skipped = true;
      });
    });
    update({ rows });
    if (skipped) toast.warning("Some pasted cells didn't fit and were left out.");
    else if (lines.length > 1 || lines[0].length > 1) toast.success(`Pasted ${lines.length} row${lines.length === 1 ? "" : "s"}.`, { autoClose: 1500 });
  }

  async function pasteFromClipboard() {
    try {
      pasteText(await navigator.clipboard.readText());
    } catch {
      toast.info(`Press ${modKey()}V to paste.`);
    }
  }

  /** Sets or toggles a style on every selected cell. */
  function styleRange(patch: Partial<CellStyle> | ((style: CellStyle) => Partial<CellStyle>)) {
    if (readOnly) return;
    const styles = { ...(sheet.styles ?? {}) };
    eachCell((row, column) => {
      const key = `${row}:${column}`;
      const before = styles[key] ?? {};
      const next = cleanCellStyle({ ...before, ...(typeof patch === "function" ? patch(before) : patch) });
      if (next) styles[key] = next;
      else delete styles[key];
    });
    update({ styles });
  }

  function toggle(key: "b" | "i" | "u" | "s" | "wrap") {
    let all = true;
    eachCell((row, column) => {
      if (!styleAt(row, column)?.[key]) all = false;
    });
    styleRange({ [key]: all ? undefined : true });
  }

  function clearFormatting() {
    const styles = { ...(sheet.styles ?? {}) };
    eachCell((row, column) => {
      delete styles[`${row}:${column}`];
    });
    update({ styles });
  }

  /* ---------------- Rows and columns ---------------- */

  function addRows(count: number, at = rowCount) {
    if (rowCount + count > DOC_LIMITS.rows) {
      toast.error(`A sheet can have up to ${DOC_LIMITS.rows} rows.`);
      return;
    }
    const rows = sheet.rows.slice();
    rows.splice(at, 0, ...Array.from({ length: count }, () => columns.map(() => "")));
    update({ rows, styles: remapStyles(sheet.styles, (row, column) => [row >= at ? row + count : row, column]) });
  }

  function deleteRows(from: number, to: number) {
    const count = to - from + 1;
    if (rowCount - count < 1) {
      toast.error("A sheet needs at least one row.");
      return;
    }
    update({
      rows: sheet.rows.filter((_, i) => i < from || i > to),
      styles: remapStyles(sheet.styles, (row, column) => (row < from ? [row, column] : row > to ? [row - count, column] : null)),
    });
    select({ r: Math.max(0, from - 1), c });
  }

  function addColumn(at: number) {
    if (columns.length >= DOC_LIMITS.columns) {
      toast.error(`A sheet can have up to ${DOC_LIMITS.columns} columns.`);
      return;
    }
    const column: SheetColumn = { id: newId("c"), name: `Column ${columns.length + 1}`, type: "text", width: 150, options: [] };
    const nextColumns = columns.slice();
    nextColumns.splice(at, 0, column);
    update({
      columns: nextColumns,
      rows: sheet.rows.map((cells) => [...cells.slice(0, at), "", ...cells.slice(at)]),
      styles: remapStyles(sheet.styles, (row, col) => [row, col >= at ? col + 1 : col]),
    });
  }

  function deleteColumns(from: number, to: number) {
    const count = to - from + 1;
    if (columns.length - count < 1) {
      toast.error("A sheet needs at least one column.");
      return;
    }
    update({
      columns: columns.filter((_, i) => i < from || i > to),
      rows: sheet.rows.map((cells) => cells.filter((_, i) => i < from || i > to)),
      styles: remapStyles(sheet.styles, (row, col) => (col < from ? [row, col] : col > to ? [row, col - count] : null)),
    });
    select({ r, c: Math.max(0, from - 1) });
  }

  function sortBy(index: number, direction: 1 | -1) {
    const frozen = sheet.frozen;
    const order = sheet.rows.slice(frozen).map((cells, i) => ({ cells, from: i + frozen, value: evaluated[i + frozen]?.[index]?.value ?? null }));
    const hasFormulas = order.some((item) => item.cells.some((cell) => cell.startsWith("=")));
    order.sort((x, y) => {
      if (x.value === null || x.value === "") return 1;
      if (y.value === null || y.value === "") return -1;
      if (typeof x.value === "number" && typeof y.value === "number") return (x.value - y.value) * direction;
      return String(x.value).localeCompare(String(y.value)) * direction;
    });
    const moved = new Map(order.map((item, i) => [item.from, i + frozen]));
    update({
      rows: [...sheet.rows.slice(0, frozen), ...order.map((item) => item.cells)],
      styles: remapStyles(sheet.styles, (row, column) => [moved.get(row) ?? row, column]),
    });
    if (hasFormulas) toast.info("Sorted. Formulas keep pointing at the same cells, so check totals.");
  }

  function editColumn(index: number) {
    const item = columns[index];
    setColumnEdit({ index, name: item.name, type: item.type, options: (item.options.length ? item.options : DEFAULT_STATUS_OPTIONS).join("\n") });
  }

  function saveColumn() {
    if (!columnEdit) return;
    const name = columnEdit.name.trim();
    if (!name) {
      toast.error("Give the column a name.");
      return;
    }
    if (name.length > DOC_LIMITS.columnName) {
      toast.error(`Keep the name under ${DOC_LIMITS.columnName} characters.`);
      return;
    }
    const options = [...new Set(columnEdit.options.split(/[\n,]/).map((item) => item.trim()).filter(Boolean))];
    if (columnEdit.type === "status" && !options.length) {
      toast.error("Add at least one status option.");
      return;
    }
    if (options.length > DOC_LIMITS.statusOptions) {
      toast.error(`Up to ${DOC_LIMITS.statusOptions} status options.`);
      return;
    }
    update({ columns: columns.map((column, i) => (i === columnEdit.index ? { ...column, name, type: columnEdit.type, options: columnEdit.type === "status" ? options : [] } : column)) });
    setColumnEdit(null);
    toast.success("Column updated.");
  }

  function resizeStart(event: React.PointerEvent, index: number) {
    if (readOnly) return;
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startWidth = columns[index].width;
    let latest = startWidth;
    const move = (e: PointerEvent) => {
      latest = Math.max(70, Math.min(480, startWidth + e.clientX - startX));
      const col = gridRef.current?.querySelector<HTMLElement>(`col[data-col="${index}"]`);
      if (col) col.style.width = `${latest}px`;
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      if (latest !== startWidth) update({ columns: columns.map((column, i) => (i === index ? { ...column, width: Math.round(latest) } : column)) });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  /* ---------------- Menus ---------------- */

  const rowsLabel = top === bottom ? "row" : `${bottom - top + 1} rows`;
  const columnsLabel = left === right ? "column" : `${right - left + 1} columns`;

  function rowItems(): MenuEntry[] {
    return [
      { label: "Insert row above", icon: <Rows3 className="h-3.5 w-3.5" />, onSelect: () => addRows(1, top) },
      { label: "Insert row below", icon: <Rows3 className="h-3.5 w-3.5" />, onSelect: () => addRows(1, bottom + 1) },
      { label: `Delete ${rowsLabel}`, icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onSelect: () => deleteRows(top, bottom) },
    ];
  }

  function columnItems(index: number): MenuEntry[] {
    return [
      { label: "Sort A → Z", icon: <ArrowDownAZ className="h-3.5 w-3.5" />, onSelect: () => sortBy(index, 1), disabled: readOnly },
      { label: "Sort Z → A", icon: <ArrowUpAZ className="h-3.5 w-3.5" />, onSelect: () => sortBy(index, -1), disabled: readOnly },
      ...(readOnly
        ? []
        : ([
            "divider",
            { label: "Rename or change type…", icon: <Settings2 className="h-3.5 w-3.5" />, onSelect: () => editColumn(index) },
            { label: "Insert column left", icon: <Columns3 className="h-3.5 w-3.5" />, onSelect: () => addColumn(left) },
            { label: "Insert column right", icon: <Columns3 className="h-3.5 w-3.5" />, onSelect: () => addColumn(right + 1) },
            { label: sheet.frozen ? "Unpin first row" : "Pin first row (keep out of sort)", icon: <Pin className="h-3.5 w-3.5" />, onSelect: () => update({ frozen: sheet.frozen ? 0 : 1 }) },
            { label: `Delete ${columnsLabel}`, icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onSelect: () => deleteColumns(left, right) },
          ] as MenuEntry[])),
    ];
  }

  function cellItems(): MenuEntry[] {
    const k = modKey();
    if (readOnly) return [{ label: "Copy", icon: <Copy className="h-3.5 w-3.5" />, shortcut: `${k}C`, onSelect: () => void copyRange() }];
    return [
      { label: "Cut", icon: <Scissors className="h-3.5 w-3.5" />, shortcut: `${k}X`, onSelect: () => void copyRange(true) },
      { label: "Copy", icon: <Copy className="h-3.5 w-3.5" />, shortcut: `${k}C`, onSelect: () => void copyRange() },
      { label: "Paste", icon: <ClipboardPaste className="h-3.5 w-3.5" />, shortcut: `${k}V`, onSelect: () => void pasteFromClipboard() },
      { label: multi ? "Clear cells" : "Clear cell", icon: <Eraser className="h-3.5 w-3.5" />, shortcut: "Del", onSelect: clearRange },
      "divider",
      { label: "Bold", icon: <Bold className="h-3.5 w-3.5" />, shortcut: `${k}B`, checked: Boolean(current.b), onSelect: () => toggle("b") },
      { label: "Italic", icon: <Italic className="h-3.5 w-3.5" />, shortcut: `${k}I`, checked: Boolean(current.i), onSelect: () => toggle("i") },
      { label: "Wrap text", icon: <WrapText className="h-3.5 w-3.5" />, checked: Boolean(current.wrap), onSelect: () => toggle("wrap") },
      { swatches: PALETTE, label: "Text colour", current: current.color, onPick: (color: string | null) => styleRange({ color: color ?? undefined }) },
      { swatches: FILLS, label: "Fill colour", current: current.bg, onPick: (color: string | null) => styleRange({ bg: color ?? undefined }) },
      { label: "Clear formatting", icon: <RemoveFormatting className="h-3.5 w-3.5" />, onSelect: clearFormatting },
      "divider",
      ...rowItems(),
      "divider",
      { label: "Insert column left", icon: <Columns3 className="h-3.5 w-3.5" />, onSelect: () => addColumn(left) },
      { label: "Insert column right", icon: <Columns3 className="h-3.5 w-3.5" />, onSelect: () => addColumn(right + 1) },
      { label: `Delete ${columnsLabel}`, icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onSelect: () => deleteColumns(left, right) },
      "divider",
      { label: `Sort by ${columns[c]?.name ?? "column"} A → Z`, icon: <ArrowDownAZ className="h-3.5 w-3.5" />, onSelect: () => sortBy(c, 1) },
      { label: `Sort by ${columns[c]?.name ?? "column"} Z → A`, icon: <ArrowUpAZ className="h-3.5 w-3.5" />, onSelect: () => sortBy(c, -1) },
    ];
  }

  /* ---------------- Keyboard ---------------- */

  function onGridKey(event: React.KeyboardEvent<HTMLDivElement>) {
    if (editing || columnEdit || menu) return;
    const key = event.key;
    const mod = event.metaKey || event.ctrlKey;
    const move = (dr: number, dc: number) => {
      event.preventDefault();
      select({ r: r + dr, c: c + dc }, event.shiftKey && key !== "Tab");
    };
    if (key === "ArrowDown") return move(1, 0);
    if (key === "ArrowUp") return move(-1, 0);
    if (key === "ArrowLeft") return move(0, -1);
    if (key === "ArrowRight") return move(0, 1);
    if (key === "Tab") return move(0, event.shiftKey ? -1 : 1);
    if (key === "Enter" || key === "F2") {
      event.preventDefault();
      startEdit();
      return;
    }
    if (key === "Escape" && multi) {
      select({ r, c });
      return;
    }
    if ((key === "Delete" || key === "Backspace") && !readOnly) {
      event.preventDefault();
      clearRange();
      return;
    }
    if (mod) {
      const lower = key.toLowerCase();
      if (lower === "c") {
        event.preventDefault();
        void copyRange();
      } else if (lower === "x" && !readOnly) {
        event.preventDefault();
        void copyRange(true);
      } else if (lower === "z" && !event.shiftKey) {
        event.preventDefault();
        undo();
      } else if (lower === "y" || (lower === "z" && event.shiftKey)) {
        event.preventDefault();
        redo();
      } else if (lower === "b" && !readOnly) {
        event.preventDefault();
        toggle("b");
      } else if (lower === "i" && !readOnly) {
        event.preventDefault();
        toggle("i");
      } else if (lower === "u" && !readOnly) {
        event.preventDefault();
        toggle("u");
      } else if (lower === "a") {
        event.preventDefault();
        setAnchor({ r: 0, c: 0 });
        setSel({ r: rowCount - 1, c: columns.length - 1 });
      }
      return;
    }
    if (key.length === 1 && !event.altKey && !readOnly) {
      const type = columns[c]?.type;
      event.preventDefault();
      if (type === "status" || type === "date") startEdit();
      else startEdit(key);
    }
  }

  function onPaste(event: React.ClipboardEvent<HTMLDivElement>) {
    if (editing || readOnly) return;
    const text = event.clipboardData.getData("text/plain");
    if (!text) return;
    event.preventDefault();
    pasteText(text);
  }

  const column = columns[c];
  const cellLabel = multi ? `${columnLetter(left)}${top + 1}:${columnLetter(right)}${bottom + 1}` : `${columnLetter(c)}${r + 1}`;
  const editor = (() => {
    if (!editing || !column) return null;
    return (
      <input
        ref={(node) => {
          inputRef.current = node;
        }}
        className="sheet-input"
        style={cellCss(current)}
        type={column.type === "date" && !draft.startsWith("=") ? "date" : "text"}
        inputMode={NUMERIC.includes(column.type) && !draft.startsWith("=") ? "decimal" : undefined}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => commit()}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit("down");
          } else if (event.key === "Tab") {
            event.preventDefault();
            commit("right");
          } else if (event.key === "Escape") {
            setEditing(false);
            gridRef.current?.focus();
          }
        }}
      />
    );
  })();

  const swatchButton = (kind: "color" | "bg", button: HTMLElement) =>
    fromButton(button, [
      kind === "color"
        ? { swatches: PALETTE, label: "Text colour", current: current.color, onPick: (color: string | null) => styleRange({ color: color ?? undefined }) }
        : { swatches: FILLS, label: "Fill colour", current: current.bg, onPick: (color: string | null) => styleRange({ bg: color ?? undefined }) },
    ]);

  return (
    <div className="flex min-h-0 flex-col">
      <div className="no-print file-toolbar">
        {!readOnly ? (
          <div className="doc-toolbar">
            <Tool label={`Undo (${modKey()}Z)`} onClick={undo} disabled={!history.undo} icon={<Undo2 className="h-4 w-4" />} />
            <Tool label={`Redo (${modKey()}Y)`} onClick={redo} disabled={!history.redo} icon={<Redo2 className="h-4 w-4" />} />
            <span className="tool-sep" />
            <select
              className="tool-select w-[64px]"
              aria-label="Font size"
              value={current.size ?? ""}
              onChange={(event) => styleRange({ size: event.target.value ? Number(event.target.value) : undefined })}
            >
              <option value="">13</option>
              {SHEET_FONT_SIZES.filter((size) => size !== 13).map((size) => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
            <Tool label={`Bold (${modKey()}B)`} pressed={Boolean(current.b)} onClick={() => toggle("b")} icon={<Bold className="h-4 w-4" />} />
            <Tool label={`Italic (${modKey()}I)`} pressed={Boolean(current.i)} onClick={() => toggle("i")} icon={<Italic className="h-4 w-4" />} />
            <Tool label={`Underline (${modKey()}U)`} pressed={Boolean(current.u)} onClick={() => toggle("u")} icon={<Underline className="h-4 w-4" />} />
            <Tool label="Strikethrough" pressed={Boolean(current.s)} onClick={() => toggle("s")} icon={<Strikethrough className="h-4 w-4" />} />
            <button type="button" className="tool-btn" title="Text colour" aria-label="Text colour" onMouseDown={(event) => event.preventDefault()} onClick={(event) => swatchButton("color", event.currentTarget)}>
              <span className="tool-color"><Baseline className="h-4 w-4" /><span style={{ backgroundColor: current.color ?? "var(--color-ink)" }} /></span>
            </button>
            <button type="button" className="tool-btn" title="Fill colour" aria-label="Fill colour" onMouseDown={(event) => event.preventDefault()} onClick={(event) => swatchButton("bg", event.currentTarget)}>
              <span className="tool-color"><PaintBucket className="h-4 w-4" /><span style={{ backgroundColor: current.bg ?? "transparent" }} /></span>
            </button>
            <span className="tool-sep" />
            <Tool label="Align left" pressed={current.align === "left"} onClick={() => styleRange({ align: current.align === "left" ? undefined : "left" })} icon={<AlignLeft className="h-4 w-4" />} />
            <Tool label="Align center" pressed={current.align === "center"} onClick={() => styleRange({ align: current.align === "center" ? undefined : "center" })} icon={<AlignCenter className="h-4 w-4" />} />
            <Tool label="Align right" pressed={current.align === "right"} onClick={() => styleRange({ align: current.align === "right" ? undefined : "right" })} icon={<AlignRight className="h-4 w-4" />} />
            <Tool label="Wrap text" pressed={Boolean(current.wrap)} onClick={() => toggle("wrap")} icon={<WrapText className="h-4 w-4" />} />
            <Tool label="Clear formatting" onClick={clearFormatting} icon={<RemoveFormatting className="h-4 w-4" />} />
            <span className="tool-sep" />
            <Tool label="Insert row below" onClick={() => addRows(1, bottom + 1)} icon={<Rows3 className="h-4 w-4" />} />
            <Tool label="Insert column right" onClick={() => addColumn(right + 1)} icon={<Columns3 className="h-4 w-4" />} />
          </div>
        ) : null}
        <div className="flex items-center gap-2 px-1 pt-1">
          <span className="grid h-8 min-w-12 place-items-center rounded-lg border border-line bg-cream px-2 text-[11.5px] font-semibold tabular-nums text-ink-soft">{cellLabel}</span>
          <span className="grid h-8 w-6 place-items-center text-ink-faint" aria-hidden><Sigma className="h-4 w-4" /></span>
          <input
            className="field !h-8 min-w-0 flex-1 !rounded-lg !py-0 font-mono !text-[12.5px]"
            aria-label={`Value of ${cellLabel}`}
            placeholder={readOnly ? "" : "Type a value or a formula like =SUM(D1:D5)"}
            value={editing ? draft : raw}
            readOnly={readOnly}
            onFocus={() => {
              if (!editing && !readOnly) {
                setDraft(raw);
                setEditing(true);
              }
            }}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commit("down");
              } else if (event.key === "Escape") {
                setEditing(false);
                gridRef.current?.focus();
              }
            }}
            onBlur={(event) => {
              if (!gridRef.current?.contains(event.relatedTarget as Node)) commit();
            }}
          />
        </div>
      </div>

      <div
        ref={gridRef}
        tabIndex={0}
        className="relative min-h-[50vh] flex-1 overflow-auto outline-none"
        onKeyDown={onGridKey}
        onPaste={onPaste}
        aria-label="Sheet"
        role="grid"
        aria-multiselectable="true"
      >
        <table className="sheet-grid" style={{ width: 46 + columns.reduce((sum, item) => sum + item.width, 0) }}>
          <colgroup>
            <col style={{ width: 46 }} />
            {columns.map((item, index) => (
              <col key={item.id} data-col={index} style={{ width: item.width }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th className="row-head">
                <button
                  type="button"
                  className="h-full w-full"
                  aria-label="Select all cells"
                  onClick={() => {
                    setAnchor({ r: 0, c: 0 });
                    setSel({ r: rowCount - 1, c: columns.length - 1 });
                  }}
                />
              </th>
              {columns.map((item, index) => {
                const inRange = index >= left && index <= right;
                return (
                  <th key={item.id} className="relative text-left" data-in-range={inRange && multi ? "true" : undefined}>
                    <button
                      type="button"
                      className="flex h-full w-full items-center gap-1.5 px-2.5 text-left hover:text-sage-dark"
                      onClick={(event) => {
                        const target = event.currentTarget;
                        if (event.shiftKey) {
                          setAnchor({ r: 0, c: anchor.c });
                          setSel({ r: rowCount - 1, c: index });
                          return;
                        }
                        if (!inRange || !(top === 0 && bottom === rowCount - 1)) {
                          setAnchor({ r: 0, c: index });
                          setSel({ r: rowCount - 1, c: index });
                        }
                        fromButton(target, columnItems(index));
                      }}
                      onContextMenu={(event) => {
                        if (!inRange) {
                          setAnchor({ r: 0, c: index });
                          setSel({ r: rowCount - 1, c: index });
                        }
                        fromEvent(event, columnItems(index));
                      }}
                      aria-haspopup="menu"
                    >
                      <span className="text-[10.5px] text-ink-faint">{columnLetter(index)}</span>
                      <span className="min-w-0 flex-1 truncate">{item.name}</span>
                      <ChevronDown className="h-3 w-3 shrink-0 opacity-60" />
                    </button>
                    {!readOnly ? <span className="absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize" onPointerDown={(event) => resizeStart(event, index)} aria-hidden /> : null}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sheet.rows.map((cells, row) => {
              const rowInRange = row >= top && row <= bottom;
              return (
                <tr key={row}>
                  <th className="row-head" data-in-range={rowInRange && multi ? "true" : undefined}>
                    <button
                      type="button"
                      className="h-full w-full hover:text-sage-dark"
                      aria-label={`Row ${row + 1}`}
                      onClick={(event) => {
                        if (event.shiftKey) {
                          setSel({ r: row, c: columns.length - 1 });
                          setAnchor({ r: anchor.r, c: 0 });
                          return;
                        }
                        setAnchor({ r: row, c: 0 });
                        setSel({ r: row, c: columns.length - 1 });
                      }}
                      onContextMenu={(event) => {
                        if (!rowInRange) {
                          setAnchor({ r: row, c: 0 });
                          setSel({ r: row, c: columns.length - 1 });
                        }
                        if (!readOnly) fromEvent(event, rowItems());
                      }}
                    >
                      {row + 1}
                    </button>
                  </th>
                  {columns.map((item, index) => {
                    const focused = row === r && index === c;
                    const inRange = rowInRange && index >= left && index <= right;
                    const value = evaluated[row]?.[index] ?? { value: null, error: null };
                    const text = formatValue(value, item, currency);
                    const numeric = typeof value.value === "number";
                    const style = styleAt(row, index);
                    return (
                      <td
                        key={item.id}
                        data-cell={`${row}:${index}`}
                        data-selected={focused}
                        data-in-range={inRange && multi ? "true" : undefined}
                        data-frozen={row < sheet.frozen}
                        data-styled={style ? "true" : undefined}
                        data-wrap={style?.wrap ? "true" : undefined}
                        style={cellCss(style)}
                        onPointerDown={(event) => {
                          if (event.button !== 0 || (focused && editing)) return;
                          pressedFocused.current = focused && !multi && !event.shiftKey;
                          if (editing) commit();
                          if (event.shiftKey) {
                            select({ r: row, c: index }, true);
                          } else if (!(focused && !multi)) {
                            select({ r: row, c: index });
                          }
                          dragging.current = true;
                        }}
                        onPointerEnter={() => {
                          if (dragging.current) setSel({ r: row, c: index });
                        }}
                        onClick={(event) => {
                          if (pressedFocused.current && !editing && event.detail === 1) startEdit();
                          pressedFocused.current = false;
                        }}
                        onDoubleClick={() => startEdit()}
                        onContextMenu={(event) => {
                          if (editing) return;
                          if (!inRange) select({ r: row, c: index });
                          fromEvent(event, cellItems());
                        }}
                        title={value.error ?? (cells[index]?.startsWith("=") ? cells[index] : undefined)}
                      >
                        {focused && editing ? (
                          editor
                        ) : item.type === "status" && (text || !readOnly) ? (
                          <span className="sheet-cell option-cell">
                            {text ? <OptionPill option={text} options={item.options} /> : null}
                            {!readOnly ? (
                              <button
                                type="button"
                                tabIndex={-1}
                                className="option-toggle"
                                aria-label={`Choose ${item.name}`}
                                aria-haspopup="menu"
                                onPointerDown={(event) => event.stopPropagation()}
                                onDoubleClick={(event) => event.stopPropagation()}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  if (editing) commit();
                                  openOptions(row, index);
                                }}
                              >
                                <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                              </button>
                            ) : null}
                          </span>
                        ) : item.type === "link" && /^https?:\/\//i.test(text) ? (
                          <span className="sheet-cell">
                            <a href={text} target="_blank" rel="noopener noreferrer nofollow" className="text-sage underline underline-offset-2" onClick={(event) => event.stopPropagation()}>
                              {text.replace(/^https?:\/\//, "")}
                            </a>
                          </span>
                        ) : (
                          <span className="sheet-cell" data-align={!style?.align && numeric ? "right" : undefined} data-error={Boolean(value.error)}>
                            {text}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {!readOnly ? (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 text-[12px] text-ink-faint">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => addRows(10)}>
            <Plus className="h-3.5 w-3.5" /> 10 more rows
          </button>
          <span className="hidden md:inline">Right-click for more · Shift+click to select a range · =SUM, AVERAGE, MIN, MAX, COUNT, ROUND, IF</span>
          <span>{rowCount} rows · {columns.length} columns</span>
        </div>
      ) : null}

      <ContextMenu menu={menu} onClose={closeMenu} />

      <Modal
        open={Boolean(columnEdit)}
        onClose={() => setColumnEdit(null)}
        title="Column settings"
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setColumnEdit(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={saveColumn}>Save</button>
          </>
        }
      >
        {columnEdit ? (
          <div className="grid gap-4">
            <label className="block">
              <span className="field-label">Name</span>
              <input className="field" maxLength={DOC_LIMITS.columnName} value={columnEdit.name} onChange={(event) => setColumnEdit({ ...columnEdit, name: event.target.value })} autoFocus />
            </label>
            <label className="block">
              <span className="field-label">Type</span>
              <select className="field" value={columnEdit.type} onChange={(event) => setColumnEdit({ ...columnEdit, type: event.target.value as ColumnType })}>
                {COLUMN_TYPES.map((item) => (
                  <option key={item.value} value={item.value}>{item.value === "currency" ? `${item.label} (${currency}) — ${moneyText(exampleAmount(750, currency), currency)}` : `${item.label} — ${item.hint}`}</option>
                ))}
              </select>
            </label>
            {columnEdit.type === "status" ? (
              <label className="block">
                <span className="field-label"><span>Options</span><span className="field-optional">one per line</span></span>
                <textarea className="field min-h-[130px]" value={columnEdit.options} onChange={(event) => setColumnEdit({ ...columnEdit, options: event.target.value })} />
              </label>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
