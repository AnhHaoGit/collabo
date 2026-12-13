"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { FileSpreadsheet, ShieldCheck, Sparkles } from "lucide-react";
import { Modal } from "@/components/campaigns/controls";
import { api, errorText } from "@/components/planner/shared";
import { FileSource, type PickedFile } from "@/components/campaigns/workspace/file-source";
import { longDay } from "@/components/campaigns/workspace/charts";
import { type FormProps } from "@/components/campaigns/workspace/sales-forms";
import { FIELD_LABEL, IMPORT_FIELDS, REQUIRED_FIELDS, buildLines, detect, guessProduct, plain, productNames, toStatus, type AmountKind, type ColumnMap, type ImportField } from "@/lib/sales-import";
import { READ_LIMITS, columnQuestion, mergeColumns, titleRow, valuesOf } from "@/lib/sales-read";
import type { Cell } from "@/lib/sheet-read";
import { ORDER_STATUS_LABEL, ORDER_STATUSES, SALES_CHANNELS, SALES_LIMITS, isSale, type ImportLine, type OrderStatus } from "@/lib/sales-types";
import { useCampaignPlace } from "@/components/campaigns/money";

const AMOUNT_LABEL: Record<AmountKind, string> = { line: "all units on the line", unit: "one unit", order: "the whole order" };

const STATUS_LABEL = { ...ORDER_STATUS_LABEL, none: "Nothing happened" };
type Issue = OrderStatus | "none";
type Columns = { map: ColumnMap; amount: AmountKind };
type Values = { statuses: (OrderStatus | null)[]; issues: (Issue | null)[]; products: (string | null)[] };

/** Parts of at most one request each. An order always stays in one part. */
function partsOf(lines: ImportLine[]): ImportLine[][] {
  const orders = new Map<string, ImportLine[]>();
  for (const line of lines) orders.set(line.orderNo, [...(orders.get(line.orderNo) ?? []), line]);
  const parts: ImportLine[][] = [[]];
  for (const order of orders.values()) {
    if (parts[parts.length - 1].length + order.length > SALES_LIMITS.linesPerRequest) parts.push([]);
    parts[parts.length - 1].push(...order);
  }
  return parts;
}

export function ImportForm({ url, view, onClose, onSaved }: FormProps) {
  const { currency, zone, money } = useCampaignPlace();
  const [file, setFile] = useState<{ name: string; header: string[]; rows: Cell[][] } | null>(null);
  const [map, setMap] = useState<ColumnMap | null>(null);
  const [amount, setAmount] = useState<AmountKind>("line");
  const [channel, setChannel] = useState("");
  const [creatorId, setCreatorId] = useState("");
  const [products, setProducts] = useState<Record<string, string>>({});
  const [statuses, setStatuses] = useState<Record<string, OrderStatus>>({});
  const [issues, setIssues] = useState<Record<string, Issue>>({});
  const [ai, setAi] = useState<{ ok: boolean; changed: ImportField[] }>({ ok: false, changed: [] });
  const [keepOthers, setKeepOthers] = useState(false);
  const [busy, setBusy] = useState("");

  const ask = async <T,>(json: object) => (await api<{ item: T }>(`${url}/read`, { method: "POST", json })).item;

  /** Reads the products and statuses by their words, then lets the AI look at them. */
  async function matchValues(header: string[], rows: Cell[][], map: ColumnMap): Promise<boolean> {
    const names = productNames(rows, map.product);
    const byName = Object.fromEntries(names.map((name) => [name, guessProduct(name, view.products)]));
    const words = valuesOf(rows, map.status, header, READ_LIMITS.statuses);
    const trouble = valuesOf(rows, map.issue, header, READ_LIMITS.statuses);
    const asIssue = (text: string): Issue => { const status = toStatus(text); return status === "cancelled" || status === "returned" ? status : "none"; };
    const byStatus = Object.fromEntries(words.map((text) => [text, toStatus(text) ?? ("pending" as const)]));
    const byIssue = Object.fromEntries(trouble.map((text) => [text, asIssue(text)]));
    setProducts(byName);
    setStatuses(byStatus);
    setIssues(byIssue);
    /* An exact name needs no second look. */
    const exact = new Set(view.products.map((product) => plain(product.name)));
    const open = new Set(valuesOf(rows, map.product, header, Infinity));
    const unsure = names.filter((name) => open.has(name) && !exact.has(plain(name))).slice(0, READ_LIMITS.products);
    if (!unsure.length && !words.length && !trouble.length) return true;
    try {
      const found = await ask<Values>({ kind: "values", statuses: words, issues: trouble, products: unsure });
      setProducts({ ...byName, ...Object.fromEntries(unsure.flatMap((name, i) => (found.products[i] === null || found.products[i] === undefined ? [] : [[name, found.products[i]]]))) });
      setStatuses({ ...byStatus, ...Object.fromEntries(words.flatMap((text, i) => (found.statuses[i] ? [[text, found.statuses[i]]] : []))) });
      setIssues({ ...byIssue, ...Object.fromEntries(trouble.flatMap((text, i) => (found.issues[i] ? [[text, found.issues[i]]] : []))) });
      return true;
    } catch {
      return false;
    }
  }

  async function open(read: () => Promise<PickedFile>) {
    setBusy("Reading the file…");
    try {
      const picked = await read();
      /* Exports often start with a cover sheet: the orders are on the longest one. */
      const sheet = picked.sheets.reduce<Cell[][]>((best, item) => (item.rows.length > best.length ? item.rows : best), []);
      if (sheet.length < 2) throw new Error("There are no orders in this file.");
      if (sheet.length > SALES_LIMITS.fileRows) toast.warn(`Only the first ${SALES_LIMITS.fileRows.toLocaleString("en")} rows are read. Export a shorter period for the rest.`);
      const rules = detect(sheet);
      /* Titles in words the rules don't know: take the first row that looks like titles. */
      const known = IMPORT_FIELDS.filter((field) => rules.map[field] >= 0).length >= 3;
      const top = known ? rules.header : titleRow(sheet);
      const at = top < 0 ? rules.header : top;
      const width = Math.max(...sheet.slice(at, at + 50).map((row) => row.length));
      const header = Array.from({ length: width }, (_, index) => String(sheet[at][index] ?? "") || `Column ${index + 1}`);
      const rows = sheet.slice(at + 1, at + 1 + SALES_LIMITS.fileRows);
      let columns: Columns & { changed: ImportField[] } = { map: rules.map, amount: rules.amount, changed: [] };
      let ok = false;
      if (known || top >= 0) {
        setBusy("AI is finding the columns…");
        try {
          columns = mergeColumns(await ask<Columns>({ kind: "columns", ...columnQuestion(header, rows, rules.map) }), rules, header, rows);
          ok = true;
        } catch { /* The rules still work without the AI. */ }
        setBusy("AI is matching products and statuses…");
      }
      const matched = await matchValues(header, rows, columns.map);
      setAi({ ok: ok && matched, changed: columns.changed });
      setMap(columns.map);
      setAmount(columns.amount);
      setFile({ name: picked.name, header, rows });
      const name = plain(picked.name);
      setChannel(SALES_CHANNELS.find((item) => name.includes(plain(item).split(" ")[0])) ?? "");
    } catch (err) {
      toast.error(errorText(err, "We could not read this file."));
    }
    setBusy("");
  }

  async function moveColumn(field: ImportField, column: number) {
    if (!file || !map) return;
    const next = { ...map, [field]: column };
    setMap(next);
    if (field !== "product" && field !== "status" && field !== "issue") return;
    setBusy("AI is matching products and statuses…");
    await matchValues(file.header, file.rows, next);
    setBusy("");
  }

  const ready = file && map ? REQUIRED_FIELDS.every((field) => map[field] >= 0) : false;
  const result = file && map && ready ? buildLines(file.rows, { map, amount, products, statuses, issues, creatorId, partners: [...view.partners, ...view.links.map((link) => ({ creatorId: link.creatorId, codes: [link.code], commission: null }))], keepOthers, currency, zone }) : null;
  const lines = result?.lines ?? [];
  const sales = lines.filter((line) => isSale(line.status));
  const days = lines.map((line) => line.day).sort();
  const count = (rows: ImportLine[]) => new Set(rows.map((line) => line.orderNo)).size;
  const skipped = result?.skipped;

  async function submit() {
    if (!file || !lines.length) return;
    if (!channel) {
      toast.error("Pick the shop this file comes from.");
      return;
    }
    const importId = crypto.randomUUID();
    const parts = partsOf(lines);
    let added = 0;
    let updated = 0;
    try {
      for (const [index, part] of parts.entries()) {
        setBusy(parts.length > 1 ? `Adding ${index + 1} of ${parts.length}…` : "Adding…");
        const { item } = await api<{ item: { added: number; updated: number } }>(`${url}/orders`, { method: "POST", json: { importId, fileName: file.name, channel, lines: part, first: index === 0 } });
        added += item.added;
        updated += item.updated;
      }
      await onSaved();
      toast.success([added ? `${added.toLocaleString("en")} orders added.` : "", updated ? `${updated.toLocaleString("en")} orders updated.` : ""].filter(Boolean).join(" "));
      onClose();
    } catch (err) {
      const done = added + updated;
      toast.error(`${errorText(err)}${done ? ` The first ${done.toLocaleString("en")} orders are saved. You can import the same file again safely.` : ""}`);
      if (done) await onSaved();
      setBusy("");
    }
  }

  return (
    <Modal
      open
      onClose={() => (busy ? undefined : onClose())}
      size="lg"
      title="Import an order file"
      description="Use the order export of TikTok Shop, Shopee, Lazada or your website, or a sheet on Collabo."
      footer={
        <>
          <button type="button" className="btn btn-secondary" disabled={Boolean(busy)} onClick={onClose}>Cancel</button>
          {file ? <button type="button" className="btn btn-primary" disabled={Boolean(busy) || !lines.length} onClick={submit}>{busy || (lines.length ? `Add ${count(lines).toLocaleString("en")} orders` : "Nothing to add")}</button> : null}
        </>
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        {!file || !map ? (
          <>
            <FileSource campaignId={url.split("/")[3]} maxRows={SALES_LIMITS.fileRows + 20} busy={busy} hint=".xlsx or .csv, up to 20,000 rows" templates={["orders"]} onPick={open} />
            <p className="flex gap-2.5 rounded-2xl bg-cream/70 px-4 py-3 text-[12px] leading-relaxed text-ink-soft"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage-dark" /> The file is read on this computer. Google&apos;s AI only gets the column titles, a few dates and amounts, the product names and the statuses, to match them. Names, phones and addresses of customers are never sent. Only the order number, day, product, quantity, amount, status and code are saved.</p>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-cream/60 px-4 py-3">
              <FileSpreadsheet className="h-5 w-5 shrink-0 text-sage-dark" />
              <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium text-ink">{file.name}</span><span className="text-[11.5px] text-ink-faint">{file.rows.length.toLocaleString("en")} rows</span></span>
              <button type="button" className="btn btn-secondary btn-sm" disabled={Boolean(busy)} onClick={() => { setFile(null); setMap(null); }}>Change</button>
            </div>

            <p className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink-soft" role="status"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-sage-dark" /> {ai.ok ? `Checked by AI.${ai.changed.length ? ` It picked: ${ai.changed.map((field) => `${FIELD_LABEL[field]} (${map[field] < 0 ? "not in this file" : `“${file.header[map[field]]}”`})`).join(", ")}.` : ""} Look over the matches below before you add the orders.` : "The AI did not check all of this file. Compare the columns, products and statuses with your file."}</p>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1.5"><span className="field-label">Shop</span>
                <select className="field" value={channel} aria-invalid={!channel} onChange={(event) => setChannel(event.target.value)}><option value="">Pick the shop</option>{SALES_CHANNELS.map((item) => <option key={item}>{item}</option>)}</select>
              </label>
              <label className="grid gap-1.5"><span className="field-label">Whose orders are these?</span>
                <select className="field" value={creatorId} onChange={(event) => setCreatorId(event.target.value)}>
                  <option value="">Read it from the code column</option>
                  {view.creators.map((creator) => <option key={creator.id} value={creator.id}>All from {creator.username}</option>)}
                </select>
              </label>
            </div>

            <details className="rounded-2xl border border-line bg-cream/40 px-4 py-3" open={!ready || undefined}>
              <summary className="cursor-pointer text-[13px] font-semibold text-ink">Columns {ready ? <span className="font-normal text-ink-faint">· found automatically, open to check</span> : <span className="font-normal text-danger">· pick the missing ones</span>}</summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {IMPORT_FIELDS.map((field) => (
                  <label key={field} className="grid min-w-0 gap-1.5">
                    <span className="field-label">{FIELD_LABEL[field]} {REQUIRED_FIELDS.includes(field) ? null : <span className="field-optional">Optional</span>}</span>
                    <select className="field" value={map[field]} disabled={Boolean(busy)} aria-invalid={REQUIRED_FIELDS.includes(field) && map[field] < 0} onChange={(event) => void moveColumn(field, Number(event.target.value))}>
                      <option value={-1}>Not in this file</option>
                      {file.header.map((title, index) => <option key={index} value={index}>{title.slice(0, 60)}</option>)}
                    </select>
                  </label>
                ))}
                <label className="grid gap-1.5"><span className="field-label">The amount is for</span>
                  <select className="field" value={amount} onChange={(event) => setAmount(event.target.value as AmountKind)}>{(Object.keys(AMOUNT_LABEL) as AmountKind[]).map((kind) => <option key={kind} value={kind}>{AMOUNT_LABEL[kind]}</option>)}</select>
                </label>
              </div>
            </details>

            {Object.keys(products).length ? (
              <div className="grid gap-2">
                <p className="text-[13px] font-semibold text-ink">Products in the file</p>
                <ul className="grid max-h-56 gap-2 overflow-y-auto pr-1">
                  {Object.keys(products).slice(0, 200).map((name) => (
                    <li key={name} className="grid items-center gap-1.5 sm:grid-cols-2 sm:gap-3">
                      <span className="truncate text-[12.5px] text-ink-soft" title={name}>{name}</span>
                      <select className="field !py-2 !text-[12.5px]" value={products[name]} aria-label={`Campaign product for ${name}`} onChange={(event) => setProducts({ ...products, [name]: event.target.value })}>
                        <option value="">Not in this campaign, leave out</option>
                        {view.products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
                      </select>
                    </li>
                  ))}
                </ul>
                {Object.keys(products).length > 200 ? <p className="text-[12px] text-ink-faint">Showing the first 200 of {Object.keys(products).length} products. The rest are matched by name.</p> : null}
              </div>
            ) : null}

            {Object.keys(statuses).length || Object.keys(issues).length ? (
              <details className="rounded-2xl border border-line bg-cream/40 px-4 py-3">
                <summary className="cursor-pointer text-[13px] font-semibold text-ink">Statuses <span className="font-normal text-ink-faint">· matched automatically, open to check</span></summary>
                <ul className="mt-3 grid gap-2">
                  {Object.entries(statuses).map(([text, status]) => (
                    <li key={text} className="grid items-center gap-1.5 sm:grid-cols-2 sm:gap-3">
                      <span className="truncate text-[12.5px] text-ink-soft" title={text}>{text}</span>
                      <select className="field !py-2 !text-[12.5px]" value={status} aria-label={`Status for ${text}`} onChange={(event) => setStatuses({ ...statuses, [text]: event.target.value as OrderStatus })}>{ORDER_STATUSES.map((item) => <option key={item} value={item}>{STATUS_LABEL[item]}</option>)}</select>
                    </li>
                  ))}
                  {Object.entries(issues).map(([text, issue]) => (
                    <li key={`issue ${text}`} className="grid items-center gap-1.5 sm:grid-cols-2 sm:gap-3">
                      <span className="truncate text-[12.5px] text-ink-soft" title={text}>{text} <span className="text-ink-faint">(cancel or return)</span></span>
                      <select className="field !py-2 !text-[12.5px]" value={issue} aria-label={`Cancel or return: ${text}`} onChange={(event) => setIssues({ ...issues, [text]: event.target.value as Issue })}>{(["none", "returned", "cancelled"] as const).map((item) => <option key={item} value={item}>{STATUS_LABEL[item]}</option>)}</select>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}

            {result && skipped ? (
              <div className="rounded-2xl bg-cream/70 px-4 py-3 text-[12.5px] leading-relaxed text-ink-soft" role="status">
                {lines.length ? (
                  <>
                    <p><strong className="font-semibold text-ink">{count(sales).toLocaleString("en")} sales, {sales.reduce((sum, line) => sum + line.units, 0).toLocaleString("en")} units, {money(sales.reduce((sum, line) => sum + line.revenue, 0))}</strong> from {longDay(days[0])} to {longDay(days[days.length - 1])}.</p>
                    <p>{(["pending", "returned", "cancelled"] as const).map((status) => `${ORDER_STATUS_LABEL[status]}: ${count(lines.filter((line) => line.status === status)).toLocaleString("en")}`).join(" · ")}</p>
                  </>
                ) : <p className="font-semibold text-ink">No order can be added yet.</p>}
                {skipped.product ? <p>{skipped.product.toLocaleString("en")} lines left out: the product is not in this campaign.</p> : null}
                {skipped.creator ? <p>{skipped.creator.toLocaleString("en")} lines left out: no creator code.</p> : null}
                {result.unknownCodes.length ? <p className="break-words">Codes nobody has yet: {result.unknownCodes.slice(0, 8).join(", ")}{result.unknownCodes.length > 8 ? "…" : ""}. Add them under Creator codes to count these orders.</p> : null}
                {skipped.unreadable ? <p>{skipped.unreadable.toLocaleString("en")} lines left out: the number, day, quantity or amount is missing.</p> : null}
              </div>
            ) : null}
            {!creatorId ? (
              <label className="flex cursor-pointer items-start gap-2.5 text-[12.5px] text-ink-soft">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--color-sage)]" checked={keepOthers} onChange={(event) => setKeepOthers(event.target.checked)} />
                <span>Also add orders without a creator. They count in the campaign&apos;s profit, so leave this off if they would have come anyway.</span>
              </label>
            ) : null}
          </>
        )}
      </div>
    </Modal>
  );
}
