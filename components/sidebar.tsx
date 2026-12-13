"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Fragment, useState } from "react";
import { ChevronsLeft, ChevronsRight } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Brand } from "@/components/brand";
import {
  BillingIcon,
  BriefcaseIcon,
  CampaignsIcon,
  ChatIcon,
  HeartIcon,
  HomeIcon,
  LogoutIcon,
  SearchIcon,
} from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import { SettingsMenu } from "@/components/settings-menu";
import { useLive } from "@/components/live/live-provider";
import { useNavCollapsed } from "@/components/nav-state";
import { WORKSPACE_ITEMS, inWorkspace } from "@/components/workspace-nav";
import {
  SEARCH_KINDS,
  SEARCH_KIND_META,
} from "@/lib/search-types";
import { ROLE_META } from "@/lib/validation";

const NAV_ITEMS = [
  { href: "/app", label: "home", icon: HomeIcon, exact: true },
  { href: "/app/search", label: "search", icon: SearchIcon, exact: false },
  { href: "/app/campaigns", label: "campaigns", icon: CampaignsIcon, exact: false },
  { href: "/app/favourites", label: "favourites", icon: HeartIcon, exact: false },
  { href: "/app/chats", label: "chats", icon: ChatIcon, exact: false },
  { href: "/app/calendar", label: "workspace", icon: BriefcaseIcon, exact: false },
  { href: "/app/billing", label: "billing", icon: BillingIcon, exact: false },
] as const;

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const { t } = usePreferences();
  const { unread } = useLive();
  const [signingOut, setSigningOut] = useState(false);
  const [collapsed, setCollapsed] = useNavCollapsed();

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
    <aside
      data-collapsed={collapsed ? "true" : undefined}
      className={`app-sidebar fixed inset-y-6 left-6 z-40 hidden flex-col rounded-[28px] border border-line/90 bg-white/85 py-6 shadow-soft backdrop-blur-xl transition-[width,padding] duration-200 lg:flex ${
        collapsed ? "w-[76px] px-3" : "w-[248px] px-4"
      }`}
    >
      <div className={`flex items-center ${collapsed ? "justify-center" : "justify-start px-1.5"}`}>
        <Brand compact href="/app" />
      </div>

      <button
        type="button"
        className="absolute -right-3 top-8 grid h-6 w-6 place-items-center rounded-full border border-line bg-white text-ink-faint shadow-soft transition-colors hover:text-sage-dark"
        onClick={() => setCollapsed(!collapsed)}
        aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
        aria-expanded={!collapsed}
        title={collapsed ? "Expand navigation" : "Collapse navigation"}
      >
        {collapsed ? <ChevronsRight className="h-3.5 w-3.5" /> : <ChevronsLeft className="h-3.5 w-3.5" />}
      </button>

      <nav aria-label="Main" className="chat-scroll -mx-1 mt-6 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1 lg:mt-7">
        {NAV_ITEMS.filter((item) => item.href !== "/app/campaigns" || user?.role === "brand").map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : item.label === "workspace"
              ? inWorkspace(pathname)
              : pathname.startsWith(item.href);
          const label = t.app[item.label];
          /* Search and Workspace open their pages under the button on wide screens. */
          const children =
            !active || collapsed
              ? []
              : item.label === "search"
                ? SEARCH_KINDS.map((kind) => ({ href: `/app/search/${kind}`, label: SEARCH_KIND_META[kind].label }))
                : item.label === "workspace"
                  ? WORKSPACE_ITEMS.map((page) => ({ href: page.href, label: t.app[page.label] }))
                  : [];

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
                <span className="nav-label truncate">{label}</span>
                {item.href === "/app/chats" && unread ? (
                  <span className="nav-badge ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1.5 text-[10.5px] font-semibold text-[#ffffff]" aria-label={`${unread} unread`}>
                    {unread > 99 ? "99+" : unread}
                  </span>
                ) : null}
              </Link>

              {children.length ? (
                <div className="flex flex-col gap-0.5 pl-[3.1rem]">
                  {children.map((child) => {
                    const current = pathname.startsWith(child.href);

                    return (
                      <Link
                        key={child.href}
                        href={child.href}
                        className={`rounded-lg px-2 py-1 text-[12px] transition-colors ${
                          current
                            ? "bg-mist font-medium text-sage-dark"
                            : "text-ink-faint hover:bg-mist/60 hover:text-sage-dark"
                        }`}
                        aria-current={current ? "page" : undefined}
                      >
                        {child.label}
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
        <div className={`flex items-center ${collapsed ? "flex-col gap-2.5" : "flex-row gap-3"}`}>
          <Link
            href="/app/profile"
            className={`flex items-center rounded-full transition-opacity hover:opacity-80 ${collapsed ? "" : "min-w-0 flex-1 gap-3"}`}
            title={t.app.profile}
          >
            <Avatar
              src={user?.avatarUrl}
              name={user?.username ?? "Collabo member"}
              size="sm"
            />
            <div className={`min-w-0 flex-1 text-left ${collapsed ? "hidden" : ""}`}>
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
