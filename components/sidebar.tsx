"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useState } from "react";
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
  SparklesIcon,
} from "@/components/icons";
import { ROLE_META } from "@/lib/validation";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: HomeIcon },
  { href: "/search", label: "Search", icon: SearchIcon },
  { href: "/campaigns", label: "All campaigns", icon: CampaignsIcon },
  { href: "/favourites", label: "Favourites", icon: HeartIcon },
  { href: "/chats", label: "Chats", icon: ChatIcon },
  { href: "/files", label: "Create file", icon: FileIcon },
  { href: "/profile", label: "Profile", icon: SparklesIcon },
] as const;

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  const user = session?.user;
  const role = user?.role ? ROLE_META[user.role] : null;

  async function handleSignOut() {
    setSigningOut(true);

    try {
      await signOut({ redirect: false });
    } finally {
      router.replace("/login");
    }
  }

  return (
    <aside className="fixed inset-y-4 left-4 z-40 flex w-[68px] flex-col rounded-[28px] border border-line/90 bg-white/85 px-2.5 py-4 shadow-soft backdrop-blur-xl lg:inset-y-6 lg:left-6 lg:w-[248px] lg:px-4 lg:py-6">
      <div className="flex items-center justify-center lg:justify-start lg:px-1.5">
        <Brand compact />
      </div>

      <nav aria-label="Main" className="mt-6 flex flex-1 flex-col gap-1.5 lg:mt-8">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className="nav-link"
              data-active={active}
              title={item.label}
            >
              <span className="nav-icon">
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="hidden truncate lg:inline">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-4 border-t border-line/80 pt-4">
        <div className="flex flex-col items-center gap-2.5 lg:flex-row lg:items-center lg:gap-3">
          <Link href="/profile" aria-label="Edit your profile" title="Profile" className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar
            src={user?.avatarUrl}
            name={user?.username ?? "Collabo member"}
            size="sm"
          />
          <div className="hidden min-w-0 flex-1 lg:block">
            <p className="truncate text-[13px] font-medium text-ink">
              {user?.username ?? "Member"}
            </p>
            <p className="truncate text-[11px] text-ink-faint">
              {role?.label ?? "Collabo"}
            </p>
          </div>
          </Link>
          <button
            type="button"
            className="icon-button"
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogoutIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
