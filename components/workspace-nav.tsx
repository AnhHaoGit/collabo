"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarIcon, FileIcon, NoteIcon, TodoIcon } from "@/components/icons";
import { usePreferences } from "@/components/preferences";

/** The member's own pages, grouped under one Workspace button. */
export const WORKSPACE_ITEMS = [
  { href: "/app/calendar", label: "calendar", icon: CalendarIcon, accent: "accent-kol" },
  { href: "/app/todos", label: "todos", icon: TodoIcon, accent: "accent-staff" },
  { href: "/app/notes", label: "notes", icon: NoteIcon, accent: "accent-brand" },
  { href: "/app/files", label: "files", icon: FileIcon, accent: "accent-agency" },
] as const;

export function inWorkspace(pathname: string): boolean {
  return WORKSPACE_ITEMS.some((item) => pathname.startsWith(item.href));
}

/** Tiles on top of each workspace page, like the ones on the search page. */
export function WorkspaceTabs() {
  const pathname = usePathname();
  const { t } = usePreferences();

  return (
    <nav aria-label={t.app.workspace} className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {WORKSPACE_ITEMS.map((item) => {
        const Icon = item.icon;
        const current = pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`${item.accent} flex items-center gap-3 rounded-2xl border px-3.5 py-3 transition-all duration-200 ${
              current
                ? "accent-gradient border-transparent shadow-lift"
                : "border-line bg-white hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent)_40%,transparent)] hover:shadow-soft"
            }`}
            aria-current={current ? "page" : undefined}
          >
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${current ? "bg-white/20 text-[#ffffff]" : "accent-soft"}`}>
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <span className={`truncate text-[13.5px] font-semibold ${current ? "text-[#ffffff]" : "text-ink"}`}>{t.app[item.label]}</span>
          </Link>
        );
      })}
    </nav>
  );
}
