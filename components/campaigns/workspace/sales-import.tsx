"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { Download, FileSpreadsheet, ShieldCheck } from "lucide-react";
import { Modal } from "@/components/campaigns/controls";
import { api, errorText } from "@/components/planner/shared";
import { DropZone } from "@/components/campaigns/workspace/shared";
import { longDay } from "@/components/campaigns/workspace/charts";
import { money, type FormProps } from "@/components/campaigns/workspace/sales-forms";
import { FIELD_LABEL, IMPORT_FIELDS, REQUIRED_FIELDS, buildLines, detect, plain, productNames, type AmountKind, type ColumnMap } from "@/lib/sales-import";
import { readSheet, type Cell } from "@/lib/sheet-read";
import { ORDER_STATUS_LABEL, SALES_CHANNELS, SALES_LIMITS, isSale, type ImportLine, type SalesProduct } from "@/lib/sales-types";

const AMOUNT_LABEL: Record<AmountKind, string> = { line: "all units on the line", unit: "one unit", order: "the whole order" };

function guessProduct(name: string, products: SalesProduct[]): string {
  const label = plain(name);
  const exact = products.find((product) => plain(product.name) === label);
  return (exact ?? products.find((product) => plain(product.name).length > 3 && (label.includes(plain(product.name)) || plain(product.name).includes(label))))?.id ?? "";
}

function downloadSample(product: string, code: string) {
  const cell = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const rows = [
    ["Order number", "Order date", "Product name", "Quantity", "Amount paid", "Order status", "Code"],
    ["A0001", "2026-12-01", product, "1", "200000", "Delivered", code],
    ["A0002", "2026-12-02", product, "2", "400000", "On the way", code],
  ];
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([`﻿${rows.map((row) => row.map(cell).join(",")).join("\r\n")}`], { type: "text/csv" }));
  link.download = "order-file-example.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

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
  const [file, setFile] = useState<{ name: string; header: string[]; rows: Cell[][] } | null>(null);
  const [map, setMap] = useState<ColumnMap | null>(null);
  const [amount, setAmount] = useState<AmountKind>("line");
  const [channel, setChannel] = useState("");
  const [creatorId, setCreatorId] = useState("");
  const [products, setProducts] = useState<Record<string, string>>({});
  const [keepOthers, setKeepOthers] = useState(false);
  const [busy, setBusy] = useState("");

  function matchProducts(rows: Cell[][], column: number) {
    setProducts(Object.fromEntries(productNames(rows, column).map((name) => [name, guessProduct(name, view.products)])));
  }

  async function open([picked]: File[]) {
    if (picked.size > 25 * 1024 * 1024) {
      toast.error("This file is larger than 25 MB. Export a shorter period.");
      return;
    }
    setBusy("Reading the file…");
    try {
      const sheet = await readSheet(picked, SALES_LIMITS.fileRows + 20);
      if (sheet.length < 2) throw new Error("There are no orders in this file.");
      if (sheet.length > SALES_LIMITS.fileRows) toast.warn(`Only the first ${SALES_LIMITS.fileRows.toLocaleString("en")} rows are read. Export a shorter period for the rest.`);
      const found = detect(sheet);
      const rows = sheet.slice(found.header + 1, found.header + 1 + SALES_LIMITS.fileRows);
      setFile({ name: picked.name, header: sheet[found.header].map((title, index) => String(title) || `Column ${index + 1}`), rows });
      setMap(found.map);
      setAmount(found.amount);
      matchProducts(rows, found.map.product);
      const name = plain(picked.name);
      setChannel(SALES_CHANNELS.find((item) => name.includes(plain(item).split(" ")[0])) ?? "");
    } catch (err) {
      toast.error(errorText(err, "We could not read this file."));
    }
    setBusy("");
  }

  const ready = file && map ? REQUIRED_FIELDS.every((field) => map[field] >= 0) : false;
  const result = file && map && ready ? buildLines(file.rows, { map, amount, products, creatorId, partners: [...view.partners, ...view.links.map((link) => ({ creatorId: link.creatorId, codes: [link.code], commission: null }))], keepOthers }) : null;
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
      description="Use the order export of TikTok Shop, Shopee, Lazada or your website, as .xlsx or .csv."
      footer={
        <>
          <button type="button" className="btn btn-secondary" disabled={Boolean(busy)} onClick={onClose}>Cancel</button>
          {file ? <button type="button" className="btn btn-primary" disabled={Boolean(busy) || !lines.length} onClick={submit}>{busy || (lines.length ? `Add ${count(lines).toLocaleString("en")} orders` : "Nothing to add")}</button> : null}
        </>
      }
    >
      <div className="grid gap-5">
        {!file || !map ? (
          <>
            <DropZone accept=".xlsx,.csv,.tsv,.txt" multiple={false} busy={busy} label="Choose a file or drop it here" hint="Up to 20,000 rows" onFiles={open} />
            <p className="flex gap-2.5 rounded-2xl bg-cream/70 px-4 py-3 text-[12px] leading-relaxed text-ink-soft"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage-dark" /> The file is read on this computer and is not uploaded. Names, phones and addresses of customers are never sent. Only the order number, day, product, quantity, amount, status and code are saved.</p>
            <button type="button" className="inline-flex items-center gap-1.5 justify-self-start text-[12.5px] font-medium text-sage-dark hover:underline" onClick={() => downloadSample(view.products[0]?.name ?? "Product name", view.partners[0]?.codes[0] ?? "CREATOR10")}><Download className="h-3.5 w-3.5" /> Download an example file</button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-cream/60 px-4 py-3">
              <FileSpreadsheet className="h-5 w-5 shrink-0 text-sage-dark" />
              <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium text-ink">{file.name}</span><span className="text-[11.5px] text-ink-faint">{file.rows.length.toLocaleString("en")} rows</span></span>
              <button type="button" className="btn btn-secondary btn-sm" disabled={Boolean(busy)} onClick={() => { setFile(null); setMap(null); }}>Change</button>
            </div>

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
                    <select className="field" value={map[field]} aria-invalid={REQUIRED_FIELDS.includes(field) && map[field] < 0} onChange={(event) => { const column = Number(event.target.value); setMap({ ...map, [field]: column }); if (field === "product") matchProducts(file.rows, column); }}>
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
