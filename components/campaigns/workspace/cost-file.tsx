"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { Sparkles, TriangleAlert } from "lucide-react";
import { Modal } from "@/components/campaigns/controls";
import { api, errorText } from "@/components/planner/shared";
import { FileSource, type PickedFile } from "@/components/campaigns/workspace/file-source";
import { useCampaignPlace } from "@/components/campaigns/money";
import { COST_TYPE_LABEL, READ_LIMITS, checkCost, costRows, readCostTemplate, type CostFinding, type CostReading } from "@/lib/sales-read";
import type { SalesView } from "@/lib/sales-types";
import type { Cell } from "@/lib/sheet-read";

type Review = { name: string; rows: string[]; found: (CostFinding & { on: boolean })[]; left: CostReading["left"]; ai: boolean };

/** Reads the costs of a file and lets the person check them before they go into the form. */
export function CostFile({ url, view, onClose, onUse }: { url: string; view: SalesView; onClose: () => void; onUse: (found: CostFinding[]) => void }) {
  const { currency, money } = useCampaignPlace();
  const [busy, setBusy] = useState("");
  const [review, setReview] = useState<Review | null>(null);

  async function open(read: () => Promise<PickedFile>) {
    setBusy("Reading the file…");
    try {
      const file = await read();
      const several = file.sheets.length > 1;
      const cells: Cell[][] = file.sheets.flatMap((sheet) => [...(several ? [[`Sheet: ${sheet.name}`]] : []), ...sheet.rows]);
      if (!cells.length) throw new Error("This file is empty.");
      if (cells.length > READ_LIMITS.costRows) throw new Error(`This file has more than ${READ_LIMITS.costRows} rows. Keep only the costs of this campaign.`);
      const template = readCostTemplate(cells, view.products, view.creators);
      let reading: CostReading | null = template;
      let ai = false;
      if (!template?.whole || !template.found.length) {
        setBusy("AI is reading the costs…");
        try {
          const { item } = await api<{ item: CostReading }>(`${url}/read`, { method: "POST", json: { kind: "costs", rows: costRows(cells) } });
          reading = { left: item.left, found: item.found.map((row) => checkCost(row, cells[row.row] ?? [], view.products)) };
          ai = true;
        } catch (err) {
          /* The template can still be used without the AI. */
          if (!template?.found.length) throw err;
          toast.warn("The AI did not answer, so only the rows Collabo knows are read.");
        }
      }
      if (!reading?.found.length) throw new Error(`We found no costs in this file. Check that it has names and amounts in ${currency}.`);
      const taken = new Set<string>();
      setReview({
        name: file.name,
        ai,
        rows: cells.map((row) => row.filter((cell) => cell !== "").join(" · ")),
        left: reading.left,
        /* A product has one cost: later ones wait for the person to choose. */
        found: reading.found.map((row) => {
          const again = row.kind === "product" && taken.has(row.productId);
          if (row.kind === "product") taken.add(row.productId);
          return { ...row, on: !again };
        }),
      });
    } catch (err) {
      toast.error(errorText(err, "We could not read this file."));
    }
    setBusy("");
  }

  const productName = (id: string) => view.products.find((product) => product.id === id)?.name ?? "";
  const toggle = (index: number) => review && setReview({ ...review, found: review.found.map((row, at) => (at === index ? { ...row, on: !row.on } : row.kind === "product" && !review.found[index].on && row.productId === review.found[index].productId && review.found[index].kind === "product" ? { ...row, on: false } : row)) });
  const chosen = review?.found.filter((row) => row.on) ?? [];
  const unsure = review?.found.filter((row) => !row.sure).length ?? 0;

  return (
    <Modal
      open
      size="lg"
      onClose={() => (busy ? undefined : onClose())}
      title="Costs from a file"
      description="Use any cost list. You check what was found before it goes into the form."
      footer={
        <>
          <button type="button" className="btn btn-secondary" disabled={Boolean(busy)} onClick={review ? () => setReview(null) : onClose}>{review ? "Pick another file" : "Back"}</button>
          {review ? <button type="button" className="btn btn-primary" disabled={!chosen.length} onClick={() => onUse(chosen)}>Put {chosen.length} into the form</button> : null}
        </>
      }
    >
      {!review ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <FileSource campaignId={url.split("/")[3]} docs maxRows={READ_LIMITS.costRows + 1} busy={busy} hint={`.xlsx or .csv, up to ${READ_LIMITS.costRows} rows`} templates={["costs", "cost-summary"]} onPick={open} />
          <p className="flex gap-2.5 rounded-2xl bg-cream/70 px-4 py-3 text-[12px] leading-relaxed text-ink-soft"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-sage-dark" /> Collabo&apos;s own templates are read here. The text of other files goes to Google&apos;s AI, without emails, phones and bank account numbers. The file is not saved.</p>
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <p className="text-[12.5px] leading-relaxed text-ink-soft" role="status"><strong className="font-semibold text-ink">{review.found.length} costs found in “{review.name}”.</strong> {review.ai ? "Each amount is compared with the row it comes from." : "Read from the template, no AI needed."}{unsure ? ` ${unsure} of them ${unsure === 1 ? "needs" : "need"} a closer look.` : ""}</p>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
            {review.found.map((row, index) => (
              <li key={index}>
                <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border border-line px-4 py-3 ${row.on ? "bg-white/70" : "bg-cream/40"}`}>
                  <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-sage)]" checked={row.on} onChange={() => toggle(index)} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="min-w-0 break-words text-[13px] font-medium text-ink">{row.kind === "product" ? productName(row.productId) : row.channel || row.label}</span>
                      <span className="text-[13px] font-semibold tabular-nums text-ink">{row.kind === "shop_percent" ? `${row.amount}%` : money(row.amount)}</span>
                    </span>
                    <span className="block text-[11.5px] text-ink-faint">{COST_TYPE_LABEL[row.kind]}{row.creatorId ? ` · ${view.creators.find((person) => person.id === row.creatorId)?.username}` : ""}{row.channel && row.label ? ` · ${row.label}` : ""}</span>
                    <span className="mt-0.5 line-clamp-2 break-words text-[11.5px] text-ink-faint">From: {review.rows[row.row]}</span>
                    {!row.sure ? <span className="mt-1 flex items-start gap-1.5 text-[11.5px] font-medium text-danger"><TriangleAlert className="mt-px h-3.5 w-3.5 shrink-0" /> {row.kind === "product" && row.amount >= (view.products.find((product) => product.id === row.productId)?.price ?? Infinity) ? "This is not lower than the selling price. Check that it is the cost of one unit." : "This amount is not written in that row. Compare it with your file."}</span> : null}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {review.left.length ? (
            <details className="rounded-2xl border border-line bg-cream/40 px-4 py-3">
              <summary className="cursor-pointer text-[13px] font-semibold text-ink">{review.left.length} {review.left.length === 1 ? "row" : "rows"} left out</summary>
              <ul className="mt-2 grid gap-2">{review.left.map((item, index) => <li key={index} className="break-words text-[12px] text-ink-soft">{review.rows[item.row]} <span className="text-ink-faint">— {item.why}</span></li>)}</ul>
            </details>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
