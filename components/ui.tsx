import type { ReactNode } from "react";

export function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-10 sm:px-8 lg:px-12 lg:py-14">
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
      <h2 className="mt-5 text-[15px] font-medium text-ink">{title}</h2>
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
