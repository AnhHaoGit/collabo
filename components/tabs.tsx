"use client";

export type TabItem = {
  id: string;
  label: string;
  count?: number;
};

/** Section switcher for long profile pages. */
export function Tabs({
  items,
  active,
  onChange,
}: {
  items: TabItem[];
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Profile sections"
      className="flex gap-1.5 overflow-x-auto rounded-full border border-line bg-white/70 p-1.5"
    >
      {items.map((item) => {
        const current = item.id === active;

        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={current}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 text-[12.5px] transition-colors ${
              current
                ? "bg-sage font-medium text-white"
                : "text-ink-soft hover:bg-mist hover:text-sage-dark"
            }`}
            onClick={() => onChange(item.id)}
          >
            {item.label}
            {typeof item.count === "number" ? (
              <span
                className={`text-[10.5px] ${
                  current ? "text-white/75" : "text-ink-faint"
                }`}
              >
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
