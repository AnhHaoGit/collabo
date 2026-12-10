import type { ReactNode } from "react";

export function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-8 lg:mb-10">
      {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[1.85rem] font-light leading-tight tracking-[-0.03em] text-ink sm:text-[2.15rem]">
            {title}
          </h1>
          {description ? (
            <p className="mt-2.5 max-w-xl text-[13.5px] leading-relaxed text-ink-soft">
              {description}
            </p>
          ) : null}
        </div>
        {children}
      </div>
    </header>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  items,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  items?: string[];
}) {
  return (
    <div className="rounded-panel border border-dashed border-sand/70 bg-white/55 px-6 py-14 text-center sm:px-10">
      {icon ? (
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-mist text-sage-dark">
          {icon}
        </span>
      ) : null}
      <h2 className="mt-5 text-[15px] font-semibold text-ink">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
        {description}
      </p>
      {items?.length ? (
        <ul className="mx-auto mt-6 flex max-w-lg flex-wrap justify-center gap-2">
          {items.map((item) => (
            <li key={item} className="tag">
              {item}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Label → value pairs. Every page uses these so the pairs look alike. */
/* ------------------------------------------------------------------ */

/** A vertical list of icon rows split by hairlines (contact, details…). */
export function InfoList({ children }: { children: ReactNode }) {
  return (
    <div className="-my-3 divide-y divide-line [&>*]:py-3">{children}</div>
  );
}

export function InfoRow({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mist text-sage-dark">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <span className="meta-label">{label}</span>
        <div className="meta-value mt-0.5">{children}</div>
      </div>
    </div>
  );
}

/** A boxed pair for grids of facts (gender, payment, lead time…). */
export function DetailTile({
  icon,
  label,
  children,
  className = "",
}: {
  icon?: ReactNode;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`info-tile ${className}`}>
      <div className="flex items-center gap-2">
        {icon ? <span className="text-sage">{icon}</span> : null}
        <span className="meta-label">{label}</span>
      </div>
      <div className="meta-value mt-1.5">{children}</div>
    </div>
  );
}

/** A headline number with its label underneath the hero of a profile. */
export function StatTile({
  icon,
  label,
  value,
}: {
  icon?: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-cream px-4 py-3.5">
      {icon ? (
        <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-sage-dark ring-1 ring-line sm:grid">
          {icon}
        </span>
      ) : null}
      <div className="min-w-0">
        <p className="truncate text-[1.2rem] font-semibold leading-tight tracking-[-0.02em] text-ink">
          {value}
        </p>
        <span className="meta-label mt-1">{label}</span>
      </div>
    </div>
  );
}

export function MetaEmpty({ children }: { children: ReactNode }) {
  return <p className="meta-empty">{children}</p>;
}
