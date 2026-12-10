"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Fragment, useState } from "react";
import { Avatar } from "@/components/avatar";
import { Brand } from "@/components/brand";
import {
  CampaignsIcon,
  ChatIcon,
  FileIcon,
  HeartIcon,
  HomeIcon,
  LogoutIcon,
  SearchIcon,
  UserIcon,
} from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import { SettingsMenu } from "@/components/settings-menu";
import {
  SEARCH_KINDS,
  SEARCH_KIND_META,
} from "@/lib/search-types";
import { ROLE_META } from "@/lib/validation";

const NAV_ITEMS = [
  { href: "/app", label: "home", icon: HomeIcon, exact: true },
  { href: "/app/profile", label: "profile", icon: UserIcon, exact: false },
  { href: "/app/search", label: "search", icon: SearchIcon, exact: false },
  { href: "/app/campaigns", label: "campaigns", icon: CampaignsIcon, exact: false },
  { href: "/app/favourites", label: "favourites", icon: HeartIcon, exact: false },
  { href: "/app/chats", label: "chats", icon: ChatIcon, exact: false },
  { href: "/app/files", label: "files", icon: FileIcon, exact: false },
] as const;

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const { t } = usePreferences();
  const [signingOut, setSigningOut] = useState(false);

  const user = session?.user;
  const role = user?.role ? ROLE_META[user.role] : null;

  async function handleSignOut() {
    setSigningOut(true);

    try {
      await signOut({ redirect: false });
    } finally {
      router.replace("/app/login");
    }
  }

  return (
    <aside className="fixed inset-y-6 left-6 z-40 hidden w-[248px] flex-col rounded-[28px] border border-line/90 bg-white/85 px-4 py-6 shadow-soft backdrop-blur-xl lg:flex">
      <div className="flex items-center justify-center lg:justify-start lg:px-1.5">
        <Brand compact href="/app" />
      </div>

      <nav aria-label="Main" className="mt-6 flex flex-1 flex-col gap-1.5 lg:mt-8">
        {NAV_ITEMS.filter((item) => item.href !== "/app/campaigns" || user?.role === "brand").map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          const label = t.app[item.label];

          return (
            <Fragment key={item.href}>
              <Link
                href={item.href}
                className="nav-link"
                data-active={active}
                title={label}
              >
                <span className="nav-icon">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="truncate">{label}</span>
              </Link>

              {/* The four search sections open under Search on wide screens. */}
              {item.href === "/app/search" && active ? (
                <div className="flex flex-col gap-0.5 pl-[3.1rem]">
                  {SEARCH_KINDS.map((kind) => {
                    const current = pathname === `/app/search/${kind}`;

                    return (
                      <Link
                        key={kind}
                        href={`/app/search/${kind}`}
                        className={`rounded-lg px-2 py-1 text-[12px] transition-colors ${
                          current
                            ? "bg-mist font-medium text-sage-dark"
                            : "text-ink-faint hover:bg-mist/60 hover:text-sage-dark"
                        }`}
                        aria-current={current ? "page" : undefined}
                      >
                        {SEARCH_KIND_META[kind].label}
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </Fragment>
          );
        })}
      </nav>

      <div className="mt-4 border-t border-line/80 pt-4">
        <div className="flex flex-col items-center gap-2.5 lg:flex-row lg:items-center lg:gap-3">
          <Link
            href="/app/profile"
            className="flex items-center gap-2.5 rounded-full transition-opacity hover:opacity-80 lg:flex-1 lg:gap-3"
            title={t.app.profile}
          >
            <Avatar
              src={user?.avatarUrl}
              name={user?.username ?? "Collabo member"}
              size="sm"
            />
            <div className="hidden min-w-0 flex-1 text-left lg:block">
              <p className="truncate text-[13px] font-medium text-ink">
                {user?.username ?? t.app.member}
              </p>
              <p className="truncate text-[11px] text-ink-faint">
                {role?.label ?? "Collabo"}
              </p>
            </div>
          </Link>
          <SettingsMenu placement="up" />
          <button
            type="button"
            className="icon-button"
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label={t.app.signOut}
            title={t.app.signOut}
          >
            <LogoutIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
