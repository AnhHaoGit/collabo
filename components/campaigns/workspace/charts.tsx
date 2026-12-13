"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";

/* Chart pieces of the Charts tab. Everything is sized in percent, so each chart
   follows its card from a phone to a wide screen. */

export const compact = (value: number | null) => (value === null ? "—" : new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value));
export const full = (value: number) => value.toLocaleString("en");
export const percent = (value: number | null) => (value === null ? "—" : `${value.toFixed(value < 10 ? 2 : 1)}%`);
export const shortDay = (value: string) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
export const longDay = (value: string) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Lifting a finger also "leaves" a chart. Only a mouse closes the numbers that way. */
const mouse = (run: () => void) => (event: PointerEvent) => {
  if (event.pointerType === "mouse") run();
};

/** `top` keeps short content under the title when a taller card sits beside it. */
export function Panel({ title, hint, action, className = "", top = false, children }: { title: string; hint?: string; action?: ReactNode; className?: string; top?: boolean; children: ReactNode }) {
  return (
    <section className={`card flex min-w-0 flex-col p-4 sm:p-6 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="section-title">{title}</h3>
          {hint ? <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">{hint}</p> : null}
        </div>
        {action}
      </div>
      <div className={`mt-5 flex min-h-0 flex-1 flex-col ${top ? "" : "justify-center"}`}>{children}</div>
    </section>
  );
}

export function NoData({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-cream/60 px-5 py-8 text-center">
      <p className="text-[13.5px] font-medium text-ink">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-[12.5px] leading-relaxed text-ink-soft">{text}</p>
    </div>
  );
}

function Tip({ x, y = 0, children }: { x: number; y?: number; children: ReactNode }) {
  return (
    <div
      className="pointer-events-none absolute z-10 w-max max-w-[200px] rounded-xl border border-line bg-white px-3 py-2 text-[12px] leading-snug text-ink shadow-lift"
      style={{ left: `${x}%`, top: `${y}%`, transform: `translate(${x < 30 ? "0" : x > 70 ? "-100%" : "-50%"}, calc(-100% - 10px))` }}
    >
      {children}
    </div>
  );
}

function Axis({ top, bottom = 0, format = compact }: { top: number; bottom?: number; format?: (value: number) => string }) {
  return (
    <div className="flex h-52 flex-col justify-between text-right text-[11px] tabular-nums text-ink-faint">
      {[1, 0.5, 0].map((step) => <span key={step} className="leading-none">{format(bottom + (top - bottom) * step)}</span>)}
    </div>
  );
}

const Grid = () => [0, 50, 100].map((line) => <span key={line} className="absolute inset-x-0 border-t border-line" style={{ top: `${line}%` }} />);

/* ------------------------------------------------------------------ */
/* Over time                                                           */
/* ------------------------------------------------------------------ */

export type DayValue = { day: string; value: number };

export type DayMark = { day: string; text: string };

/** Running total as a line, or what each day added as columns. Marks point at days when something happened. */
export function TimeChart({ points, kind, noun, marks = [] }: { points: DayValue[]; kind: "line" | "columns"; noun: string; marks?: DayMark[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const values = points.map((point) => point.value);
  const high = Math.max(...values, 0);
  const low = Math.min(...values);
  const pad = Math.max((high - low) * 0.15, high * 0.005, 1);
  const bottom = kind === "line" ? Math.max(Math.round(low - pad), 0) : 0;
  const top = kind === "line" ? Math.round(high + pad) : Math.max(high, 1);
  /* Columns sit in the middle of their day; the line runs from edge to edge. */
  const x = (index: number) => (kind === "columns" ? ((index + 0.5) / points.length) * 100 : points.length > 1 ? (index / (points.length - 1)) * 100 : 50);
  const y = (value: number) => 100 - ((Math.max(value, bottom) - bottom) / (top - bottom)) * 100;
  const line = points.map((point, index) => `${index ? "L" : "M"}${x(index)} ${y(point.value)}`).join(" ");
  const at = hover !== null && hover < points.length ? hover : null;

  function move(event: PointerEvent) {
    const area = box.current?.getBoundingClientRect();
    if (!area) return;
    const share = Math.min(Math.max((event.clientX - area.left) / area.width, 0), 1);
    setHover(kind === "columns" ? Math.min(Math.floor(share * points.length), points.length - 1) : Math.round(share * (points.length - 1)));
  }

  const last = points[points.length - 1];
  const dot = at ?? points.length - 1;
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 pt-2">
      <Axis top={top} bottom={bottom} />
      <div
        ref={box}
        className="chart-hit relative h-52 touch-pan-y"
        tabIndex={0}
        role="img"
        aria-label={`${noun} from ${shortDay(points[0].day)} to ${longDay(last.day)}. Latest: ${full(last.value)}. Use the arrow keys to read each day.`}
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={mouse(() => setHover(null))}
        onBlur={() => setHover(null)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          setHover(Math.min(Math.max((at ?? points.length - 1) + (event.key === "ArrowLeft" ? -1 : 1), 0), points.length - 1));
        }}
      >
        <Grid />
        {points.map((point, index) => marks.some((mark) => mark.day === point.day) ? (
          <span key={point.day} className="absolute inset-y-0 border-l border-dashed border-sage-dark/60" style={{ left: `${x(index)}%` }}>
            <span className="absolute -top-1.5 left-0 h-2.5 w-2.5 -translate-x-1/2 rotate-45 rounded-[2px] bg-sage-dark" />
          </span>
        ) : null)}
        {kind === "line" ? (
          <>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
              <path d={`${line} L100 100 L0 100 Z`} fill="var(--color-sage)" opacity="0.12" />
              <path d={line} fill="none" stroke="var(--color-sage)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {at !== null ? <span className="absolute inset-y-0 border-l border-ink-faint/60" style={{ left: `${x(at)}%` }} /> : null}
            <span className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sage ring-2 ring-[var(--color-white)]" style={{ left: `${x(dot)}%`, top: `${y(points[dot].value)}%` }} />
          </>
        ) : (
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {points.map((point, index) => (
              <span key={point.day} className="flex h-full min-w-0 flex-1 items-end justify-center">
                <span className={`block w-full max-w-[34px] rounded-t transition-colors ${at === index ? "bg-sage-deep" : "bg-sage"}`} style={{ height: `${point.value > 0 ? Math.max((point.value / top) * 100, 1) : 0}%` }} />
              </span>
            ))}
          </div>
        )}
        {at !== null ? (
          <Tip x={x(at)} y={y(points[at].value)}>
            <strong className="block text-[13px]">{kind === "columns" && points[at].value > 0 ? "+" : ""}{full(points[at].value)}</strong>
            <span className="text-ink-soft">{noun.toLowerCase()} · {longDay(points[at].day)}</span>
            {marks.filter((mark) => mark.day === points[at].day).slice(0, 3).map((mark) => <span key={mark.text} className="mt-0.5 line-clamp-1 text-sage-dark">{mark.text}</span>)}
          </Tip>
        ) : null}
      </div>
      <span />
      <div className={`mt-2 flex text-[11px] text-ink-faint ${points.length > 1 ? "justify-between" : "justify-center"}`}>
        <span>{shortDay(points[0].day)}</span>
        {points.length > 1 ? <span>{shortDay(last.day)}</span> : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Part of a whole                                                     */
/* ------------------------------------------------------------------ */

export type Slice = { id: string; label: string; value: number; color: string };

export function Legend({ items }: { items: { id: string; label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-ink-soft">
      {items.map((item) => (
        <li key={item.id} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: item.color }} /> {item.label}
        </li>
      ))}
    </ul>
  );
}

export function Donut({ slices, noun }: { slices: Slice[]; noun: string }) {
  const [active, setActive] = useState<string | null>(null);
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const shown = slices.find((slice) => slice.id === active) ?? null;
  /* pathLength makes the circle 100 units long; a small gap keeps neighbours apart. */
  const gap = slices.length > 1 ? 0.8 : 0;
  const share = (slice: Slice) => (slice.value / total) * 100;
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-center lg:flex-col">
      <div className="relative h-40 w-40 shrink-0" onPointerLeave={mouse(() => setActive(null))}>
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="img" aria-label={slices.map((slice) => `${slice.label} ${Math.round(share(slice))}%`).join(", ")}>
          {slices.map((slice, index) => {
            const start = slices.slice(0, index).reduce((sum, item) => sum + share(item), 0);
            return (
              <circle
                key={slice.id}
                cx="50"
                cy="50"
                r="41"
                fill="none"
                stroke={slice.color}
                strokeWidth={active === slice.id ? 16 : 13}
                pathLength={100}
                strokeDasharray={`${Math.max(share(slice) - gap, 0.4)} 100`}
                strokeDashoffset={-start}
                className="transition-[stroke-width] duration-150"
                onPointerEnter={() => setActive(slice.id)}
                onPointerDown={() => setActive(slice.id)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <span className="text-[1.35rem] font-semibold leading-tight tracking-[-0.02em] text-ink">{compact(shown?.value ?? total)}</span>
          <span className="max-w-[6rem] truncate text-[11.5px] text-ink-faint">{shown?.label ?? noun}</span>
        </div>
      </div>
      <ul className="w-full min-w-0 max-w-[18rem] space-y-1 text-[12.5px]">
        {slices.map((slice) => (
          <li key={slice.id} className={`flex items-center gap-2 rounded-lg px-2 py-1 transition-colors ${active === slice.id ? "bg-cream" : ""}`} onPointerEnter={() => setActive(slice.id)} onPointerLeave={mouse(() => setActive(null))}>
            <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: slice.color }} />
            <span className="min-w-0 flex-1 truncate text-ink-soft">{slice.label}</span>
            <span className="font-semibold tabular-nums text-ink">{compact(slice.value)}</span>
            <span className="w-9 text-right tabular-nums text-ink-faint">{share(slice) < 1 ? "<1" : Math.round(share(slice))}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Comparing                                                           */
/* ------------------------------------------------------------------ */

export type BarRow = { id: string; label: string; lead?: ReactNode; note?: string; value: number };

export function RankBars({ rows, onPick, pickLabel }: { rows: BarRow[]; onPick?: (id: string) => void; pickLabel?: string }) {
  const max = Math.max(...rows.map((row) => row.value), 1);
  return (
    <ul className="-mx-2 grid grid-cols-[minmax(0,1fr)] gap-1">
      {rows.map((row) => {
        const body = (
          <>
            {row.lead}
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-3 text-[12.5px]">
                <span className="truncate text-ink">{row.label}{row.note ? <span className="text-ink-faint"> · {row.note}</span> : null}</span>
                <span className="shrink-0 font-semibold tabular-nums text-ink" title={full(row.value)}>{compact(row.value)}</span>
              </span>
              <span className="mt-1.5 block h-2.5 rounded-r bg-cream">
                <span className="block h-full rounded-r bg-sage" style={{ width: `${row.value ? Math.max((row.value / max) * 100, 1) : 0}%` }} />
              </span>
            </span>
          </>
        );
        const style = "flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left";
        return (
          <li key={row.id}>
            {onPick ? <button type="button" className={`${style} transition-colors hover:bg-cream`} title={pickLabel} onClick={() => onPick(row.id)}>{body}</button> : <div className={style}>{body}</div>}
          </li>
        );
      })}
    </ul>
  );
}

export type StackRow = { id: string; label: string; parts: Slice[] };

/** Every bar is 100% wide: it compares the mix, not the size. */
export function StackBars({ rows }: { rows: StackRow[] }) {
  const [active, setActive] = useState<{ row: string; part: string } | null>(null);
  return (
    <ul className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {rows.map((row) => {
        const total = row.parts.reduce((sum, part) => sum + part.value, 0);
        const parts = row.parts.filter((part) => part.value > 0);
        const index = active?.row === row.id ? parts.findIndex((part) => part.id === active.part) : -1;
        const share = (part: Slice) => (part.value / total) * 100;
        const middle = index >= 0 ? parts.slice(0, index).reduce((sum, part) => sum + share(part), 0) + share(parts[index]) / 2 : 0;
        return (
          <li key={row.id}>
            <p className="flex items-baseline justify-between gap-3 text-[12.5px]">
              <span className="truncate text-ink">{row.label}</span>
              <span className="shrink-0 tabular-nums text-ink-faint">{compact(total)} in total</span>
            </p>
            <div className="relative mt-1.5" onPointerLeave={mouse(() => setActive(null))}>
              <div className="flex h-6 gap-[2px] overflow-hidden rounded-md" role="img" aria-label={`${row.label}: ${parts.map((part) => `${part.label} ${Math.round(share(part))}%`).join(", ")}`}>
                {parts.map((part) => (
                  <span key={part.id} className="min-w-[3px]" style={{ flexGrow: part.value, flexBasis: 0, backgroundColor: part.color }} onPointerEnter={() => setActive({ row: row.id, part: part.id })} onPointerDown={() => setActive({ row: row.id, part: part.id })} />
                ))}
              </div>
              {index >= 0 ? (
                <Tip x={middle}><strong className="block text-[13px]">{full(parts[index].value)} {parts[index].label.toLowerCase()}</strong><span className="text-ink-soft">{percent(share(parts[index]))} of all reactions</span></Tip>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Reach against engagement                                            */
/* ------------------------------------------------------------------ */

export type Dot = { id: string; title: string; note: string; x: number; y: number };

/** Views run on a log scale, because one viral post would squeeze all others into a corner. */
export function Scatter({ dots, onOpen }: { dots: Dot[]; onOpen: (id: string) => void }) {
  const [active, setActive] = useState<string | null>(null);
  const logs = dots.map((dot) => Math.log10(Math.max(dot.x, 1)));
  const from = Math.floor(Math.min(...logs));
  const to = Math.max(Math.ceil(Math.max(...logs)), from + 1);
  const top = Math.max(...dots.map((dot) => dot.y), 0.1) * 1.15;
  const ticks = Array.from({ length: to - from + 1 }, (_, index) => from + index);
  const left = (dot: Dot) => ((Math.log10(Math.max(dot.x, 1)) - from) / (to - from)) * 100;
  const height = (dot: Dot) => 100 - (dot.y / top) * 100;
  const shown = dots.find((dot) => dot.id === active);
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 pt-2">
      <Axis top={top} format={(value) => `${value.toFixed(top < 10 ? 1 : 0)}%`} />
      <div className="relative h-52" onPointerLeave={mouse(() => setActive(null))}>
        <Grid />
        {dots.map((dot) => (
          <button
            key={dot.id}
            type="button"
            className="absolute grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full"
            style={{ left: `${left(dot)}%`, top: `${height(dot)}%`, zIndex: active === dot.id ? 5 : undefined }}
            aria-label={`${dot.title}: ${full(dot.x)} views, ${percent(dot.y)} engagement. Open the post.`}
            onPointerEnter={mouse(() => setActive(dot.id))}
            onFocus={() => setActive(dot.id)}
            onBlur={() => setActive(null)}
            /* A finger has no hover: the first tap shows the numbers, the second opens the post. */
            onPointerDown={(event) => { event.currentTarget.dataset.ready = String(event.pointerType !== "touch" || active === dot.id); }}
            onClick={(event) => { if (event.detail === 0 || event.currentTarget.dataset.ready !== "false") onOpen(dot.id); else setActive(dot.id); }}
          >
            <span className={`rounded-full ring-2 ring-[var(--color-white)] transition-all ${active === dot.id ? "h-4 w-4 bg-sage-deep" : "h-3 w-3 bg-sage"}`} />
          </button>
        ))}
        {shown ? (
          <Tip x={left(shown)} y={height(shown)}>
            <strong className="line-clamp-2 text-[12.5px]">{shown.title}</strong>
            <span className="block text-ink-soft">{full(shown.x)} views · {percent(shown.y)} engagement</span>
            <span className="block text-ink-faint">{shown.note}</span>
          </Tip>
        ) : null}
      </div>
      <span />
      <div className="mt-2">
        <div className="flex justify-between text-[11px] tabular-nums text-ink-faint">{ticks.map((tick) => <span key={tick}>{compact(10 ** tick)}</span>)}</div>
        <p className="mt-1 text-center text-[11px] text-ink-faint">Views</p>
      </div>
    </div>
  );
}
