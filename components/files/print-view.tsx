"use client";

import { useEffect, useMemo, useState } from "react";
import { Printer } from "lucide-react";
import { api, errorText } from "@/components/planner/shared";
import { filledHtml } from "@/lib/file-export";
import { CONTRACT_STATUS_META, PAIR_META, PARTY_LABEL, smartFieldText, type CellStyle, type DocumentView } from "@/lib/doc-types";
import { DEFAULT_CURRENCY, formatMoney, moneyText } from "@/lib/money";
import { evaluateSheet } from "@/lib/sheet-formula";

const day = (value: string) => (value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function PrintView({ id }: { id: string }) {
  const [file, setFile] = useState<DocumentView | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function run() {
      try {
        const data = await api<{ document: DocumentView }>(`/api/documents/${id}`);
        setFile(data.document);
      } catch (err) {
        setError(errorText(err, "Could not open this file."));
      }
    }
    void run();
  }, [id]);

  const html = useMemo(() => (file ? filledHtml(file) : ""), [file]);

  /* Opened from "Export → PDF": show the print dialog once the file is drawn. */
  useEffect(() => {
    if (!file || new URLSearchParams(window.location.search).get("print") !== "1") return;
    const timer = setTimeout(() => window.print(), 500);
    return () => clearTimeout(timer);
  }, [file]);
  const values = useMemo(() => (file?.sheet ? evaluateSheet(file.sheet.rows) : []), [file]);

  if (error) return <p className="print-light min-h-screen p-10 text-center text-[14px]">{error}</p>;
  if (!file) return <div className="print-light min-h-screen" />;
  const contract = file.contract;

  return (
    <div className="print-light min-h-screen px-4 py-8 sm:px-8">
      <div className="no-print mx-auto mb-6 flex max-w-[820px] items-center justify-between gap-3">
        <p className="text-[13px] text-ink-soft">Use “Save as PDF” in the print dialog to download.</p>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
          <Printer className="h-3.5 w-3.5" /> Print / Save PDF
        </button>
      </div>
      <article className="print-sheet mx-auto max-w-[820px] rounded-[20px] border border-line bg-white p-6 shadow-soft sm:p-12">
        <header className="border-b border-line pb-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
            Collabo · {contract ? `${PAIR_META[contract.pairType].label} contract` : file.kind === "sheet" ? "Sheet" : "Document"}
            {contract ? ` · ${CONTRACT_STATUS_META[contract.status].label}` : ""}
          </p>
          <h1 className="mt-2 text-[24px] font-semibold leading-tight text-ink">{file.title}</h1>
          {file.campaign ? <p className="mt-1 text-[13px] text-ink-soft">Campaign: {file.campaign.name}</p> : null}
        </header>

        {contract ? (
          <>
            <section className="mt-6 grid gap-4 sm:grid-cols-2">
              {contract.parties.map((party, index) => (
                <div key={index} className="rounded-2xl border border-line p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">Party {index === 0 ? "A" : "B"} · {PARTY_LABEL[party.kind]}</p>
                  <p className="mt-1 text-[15px] font-semibold text-ink">{party.name}</p>
                  <p className="text-[12.5px] text-ink-soft">Signer: {party.representative?.username ?? "—"}{party.representativeTitle ? `, ${party.representativeTitle}` : ""}</p>
                </div>
              ))}
            </section>
            <section className="mt-6">
              <h2 className="text-[14px] font-semibold text-ink">Key terms</h2>
              <table className="mt-2 w-full border-collapse text-[13px]">
                <tbody>
                  {[
                    ["Dates", `${day(contract.terms.startDate)} – ${day(contract.terms.endDate)}`],
                    ["Total fee", `${formatMoney(contract.terms.fee, contract.campaign.currency)}${contract.terms.fee ? (contract.terms.vatIncluded ? " (VAT included)" : " (before VAT)") : ""}`],
                    ["Payments", smartFieldText("payments", contract)],
                    ["Usage rights", smartFieldText("usage", contract)],
                    ["Exclusivity", smartFieldText("exclusivity", contract)],
                    ["Revisions / review", `${contract.terms.revisions} rounds · ${contract.terms.approvalDays} working days`],
                    ...(contract.terms.kpis ? [["KPIs", contract.terms.kpis]] : []),
                    ...(contract.terms.rules ? [["Content rules", contract.terms.rules]] : []),
                    ...(contract.terms.cancellation ? [["Cancellation", contract.terms.cancellation]] : []),
                  ].map(([label, value]) => (
                    <tr key={label}>
                      <th className="w-40 border border-line bg-cream px-3 py-2 text-left align-top font-semibold">{label}</th>
                      <td className="whitespace-pre-line border border-line px-3 py-2">{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <table className="mt-4 w-full border-collapse text-[13px]">
                <thead>
                  <tr>
                    {["Platform", "Format", "Qty", "Post by", "Notes"].map((head) => <th key={head} className="border border-line bg-cream px-3 py-2 text-left">{head}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {contract.terms.deliverables.map((item) => (
                    <tr key={item.id}>
                      <td className="border border-line px-3 py-2">{item.platform}</td>
                      <td className="border border-line px-3 py-2">{item.format}</td>
                      <td className="border border-line px-3 py-2">{item.quantity}</td>
                      <td className="border border-line px-3 py-2">{day(item.dueDate)}</td>
                      <td className="border border-line px-3 py-2">{item.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        ) : null}

        {file.kind === "sheet" && file.sheet ? (
          <table className="mt-6 w-full border-collapse text-[12px]">
            <thead>
              <tr>{file.sheet.columns.map((column) => <th key={column.id} className="border border-line bg-cream px-2 py-1.5 text-left">{column.name}</th>)}</tr>
            </thead>
            <tbody>
              {file.sheet.rows
                .filter((cells) => cells.some((cell) => cell !== ""))
                .map((cells, row) => (
                  <tr key={row}>
                    {cells.map((_, index) => {
                      const value = values[file.sheet!.rows.indexOf(cells)]?.[index];
                      const shown = value?.error ? "#ERROR" : typeof value?.value === "number" && file.sheet!.columns[index].type === "currency" ? moneyText(value.value, file.sheet!.currency ?? DEFAULT_CURRENCY) : String(value?.value ?? "");
                      return <td key={index} className="border border-line px-2 py-1.5" style={cellCss(file.sheet!.styles?.[`${file.sheet!.rows.indexOf(cells)}:${index}`])}>{shown}</td>;
                    })}
                  </tr>
                ))}
            </tbody>
          </table>
        ) : (
          <div className="doc-paper mt-6" data-print="true" dangerouslySetInnerHTML={{ __html: html }} />
        )}

        {contract ? (
          <section className="mt-10 grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
            {contract.parties.map((party, index) => (
              <div key={index}>
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">For {party.name}</p>
                {party.signature ? (
                  <>
                    <p className="mt-3 font-serif text-[22px] italic text-ink">{party.signature.name}</p>
                    <p className="text-[12px] text-ink-soft">{party.signature.title || party.representative?.username} · signed {when(party.signature.signedAt)}</p>
                  </>
                ) : (
                  <p className="mt-8 border-b border-ink-faint pb-1 text-[12px] text-ink-faint">Not signed yet</p>
                )}
              </div>
            ))}
          </section>
        ) : null}
      </article>
    </div>
  );
}

function cellCss(style: CellStyle | undefined): React.CSSProperties | undefined {
  if (!style) return undefined;
  return {
    fontWeight: style.b ? 700 : undefined,
    fontStyle: style.i ? "italic" : undefined,
    textDecoration: [style.u ? "underline" : "", style.s ? "line-through" : ""].filter(Boolean).join(" ") || undefined,
    color: style.color,
    backgroundColor: style.bg,
    textAlign: style.align,
    whiteSpace: style.wrap ? "pre-wrap" : undefined,
    fontSize: style.size,
  };
}
