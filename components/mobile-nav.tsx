"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useState } from "react";
import { Brand } from "@/components/brand";
import {
  CampaignsIcon,
  ChatIcon,
  HeartIcon,
  HomeIcon,
  LogoutIcon,
  SearchIcon,
  UserIcon,
} from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import { SettingsMenu } from "@/components/settings-menu";

const NAV_ITEMS = [
  { href: "/app", labelKey: "home", icon: HomeIcon, exact: true },
  { href: "/app/search", labelKey: "search", icon: SearchIcon, exact: false },
  { href: "/app/campaigns", labelKey: "campaigns", icon: CampaignsIcon, exact: false },
  { href: "/app/favourites", labelKey: "favourites", icon: HeartIcon, exact: false },
  { href: "/app/chats", labelKey: "chats", icon: ChatIcon, exact: false },
  { href: "/app/profile", labelKey: "profile", icon: UserIcon, exact: false },
] as const;

/** Small top bar: brand, settings and sign out. Phones only. */
export function MobileTopBar() {
  const router = useRouter();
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
    <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-line/80 bg-ivory/90 px-4 py-3 backdrop-blur-xl lg:hidden">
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
      </div>
    </header>
  );
}

/** Bottom tab bar. Keeps the full width for content above it. */
export function MobileBottomNav() {
  const pathname = usePathname();
  const { t } = usePreferences();
  const { data: session } = useSession();
  /* All campaigns is a brand page. */
  const items = NAV_ITEMS.filter(
    (item) => item.href !== "/app/campaigns" || session?.user?.role === "brand",
  );

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-ivory/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      <ul className={`grid ${items.length > 5 ? "grid-cols-6" : "grid-cols-5"}`}>
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`flex flex-col items-center gap-1 px-1 py-2.5 text-[10px] transition-colors ${
                  active ? "text-sage-dark" : "text-ink-faint"
                }`}
                aria-current={active ? "page" : undefined}
              >
                <span
                  className={`grid h-9 w-9 place-items-center rounded-full transition-colors ${
                    active ? "bg-sage text-white" : "bg-mist/70 text-sage-dark"
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="max-w-full truncate">{t.app[item.labelKey]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
