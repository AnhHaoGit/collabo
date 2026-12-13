"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useState } from "react";
import { ChevronDown, Menu } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Brand } from "@/components/brand";
import {
  BriefcaseIcon,
  CampaignsIcon,
  ChatIcon,
  HeartIcon,
  HomeIcon,
  LogoutIcon,
  MoreIcon,
  SearchIcon,
} from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import { SettingsMenu } from "@/components/settings-menu";
import { useLive } from "@/components/live/live-provider";
import { useNavCollapsed } from "@/components/nav-state";
import { inWorkspace } from "@/components/workspace-nav";

const NAV_ITEMS = [
  { href: "/app", labelKey: "home", icon: HomeIcon, exact: true },
  { href: "/app/search", labelKey: "search", icon: SearchIcon, exact: false },
  { href: "/app/chats", labelKey: "chats", icon: ChatIcon, exact: false },
  { href: "/app/calendar", labelKey: "workspace", icon: BriefcaseIcon, exact: false },
] as const;

const MORE_ITEMS = [
  { href: "/app/favourites", labelKey: "favourites", icon: HeartIcon },
  { href: "/app/campaigns", labelKey: "campaigns", icon: CampaignsIcon },
] as const;

/** Small top bar: brand, settings, sign out and the profile picture. Phones only. */
export function MobileTopBar() {
  const router = useRouter();
  const { data: session } = useSession();
  const { t } = usePreferences();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);

    try {
      await signOut({ redirect: false });
    } finally {
      router.replace("/app/login");
    }
  }

  return (
    <header className="mobile-top-bar sticky top-0 z-40 flex h-[calc(var(--top-bar-h)+env(safe-area-inset-top))] items-center justify-between gap-3 border-b border-line/80 bg-ivory/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
      <Brand compact href="/app" />
      <div className="flex items-center gap-2">
        <SettingsMenu placement="down" />
        <button
          type="button"
          className="icon-button"
          onClick={handleSignOut}
          disabled={signingOut}
          aria-label={t.app.signOut}
        >
          <LogoutIcon className="h-4 w-4" />
        </button>
        <Link href="/app/profile" className="shrink-0 rounded-full transition-opacity hover:opacity-80" aria-label={t.app.profile} title={t.app.profile}>
          <Avatar src={session?.user?.avatarUrl} name={session?.user?.username ?? "Collabo member"} size="sm" />
        </Link>
      </div>
    </header>
  );
}

/** Bottom tab bar: the main pages plus, for brands, a "More" sheet. */
export function MobileBottomNav() {
  const pathname = usePathname();
  const { t } = usePreferences();
  const { data: session } = useSession();
  const { unread } = useLive();
  const [moreOpen, setMoreOpen] = useState(false);
  const [collapsed, setCollapsed] = useNavCollapsed();
  /* All campaigns is a brand page. */
  const isBrand = session?.user?.role === "brand";
  const extra = MORE_ITEMS.filter((item) => item.href !== "/app/campaigns" || isBrand);
  /* With a single page left, it takes the place of the More button. */
  const tabs = isBrand ? NAV_ITEMS : [...NAV_ITEMS, ...extra.map((item) => ({ ...item, exact: false }))];
  const moreActive = extra.some((item) => pathname.startsWith(item.href));

  const tabClass = (active: boolean) =>
    `flex w-full flex-col items-center gap-1 px-1 py-2.5 text-[10px] transition-colors ${
      active ? "text-sage-dark" : "text-ink-faint"
    }`;
  const iconClass = (active: boolean) =>
    `relative grid h-9 w-9 place-items-center rounded-full transition-colors ${
      active ? "bg-sage text-white" : "bg-mist/70 text-sage-dark"
    }`;

  return (
    <>
      {moreOpen ? (
        <div className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] lg:hidden" onClick={() => setMoreOpen(false)}>
          <div
            className="rise absolute inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] rounded-[24px] border border-line bg-white p-3 shadow-lift"
            onClick={(event) => event.stopPropagation()}
          >
            <ul className="grid grid-cols-2 gap-2">
              {extra.map((item) => {
                const Icon = item.icon;
                const active = pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      className={`flex flex-col items-center gap-1.5 rounded-2xl px-2 py-3 text-[11px] transition-colors ${
                        active ? "bg-sage text-white" : "bg-cream text-ink-soft hover:bg-mist"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                      <span className="truncate">{t.app[item.labelKey]}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : null}

      {collapsed ? (
        <button
          type="button"
          className="mobile-bottom-nav mobile-nav-fab fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-40 grid h-12 w-12 place-items-center rounded-full border border-line bg-ivory/95 text-sage-dark shadow-lift backdrop-blur-xl lg:hidden"
          onClick={() => setCollapsed(false)}
          aria-label="Show navigation"
          title="Show navigation"
        >
          <Menu className="h-5 w-5" />
          {unread ? <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-ivory bg-danger" /> : null}
        </button>
      ) : null}

      <nav
        aria-label="Main"
        hidden={collapsed}
        className="mobile-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-ivory/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <ul className="grid grid-cols-[repeat(5,minmax(0,1fr))_2rem]">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : item.labelKey === "workspace"
                ? inWorkspace(pathname)
                : pathname.startsWith(item.href);

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className={tabClass(active)}
                  aria-current={active ? "page" : undefined}
                >
                  <span className={iconClass(active)}>
                    <Icon className="h-[18px] w-[18px]" />
                    {item.href === "/app/chats" && unread ? (
                      <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[9px] font-semibold text-[#ffffff]">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    ) : null}
                  </span>
                  <span className="max-w-full truncate">{t.app[item.labelKey]}</span>
                </Link>
              </li>
            );
          })}
          {isBrand ? (
            <li>
              <button
                type="button"
                className={tabClass(moreActive || moreOpen)}
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((value) => !value)}
              >
                <span className={iconClass(moreActive || moreOpen)}>
                  <MoreIcon className="h-[18px] w-[18px]" />
                </span>
                <span className="max-w-full truncate">{t.app.more}</span>
              </button>
            </li>
          ) : null}
          <li className="flex">
            <button
              type="button"
              className="flex w-full items-center justify-center text-ink-faint transition-colors hover:text-sage-dark"
              onClick={() => {
                setMoreOpen(false);
                setCollapsed(true);
              }}
              aria-label="Hide navigation"
              title="Hide navigation"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
