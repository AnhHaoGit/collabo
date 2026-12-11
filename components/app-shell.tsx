"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect } from "react";
import { LiveProvider } from "@/components/live/live-provider";
import { MobileBottomNav, MobileTopBar } from "@/components/mobile-nav";
import { NetworkStatus } from "@/components/network-status";
import { useNavCollapsed, useViewportVars } from "@/components/nav-state";
import { usePreferences } from "@/components/preferences";
import { Sidebar } from "@/components/sidebar";

function BootScreen() {
  const { t } = usePreferences();

  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="flex items-center gap-3 text-[13px] text-ink-soft">
        <span className="h-2 w-2 animate-pulse rounded-full bg-sage" />
        {t.app.loading}
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [navCollapsed] = useNavCollapsed();
  useViewportVars();
  const needsUsername = Boolean(session?.user?.needsUsername);
  const needsRole = Boolean(session?.user?.needsRole);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/app/login");
    } else if (status === "authenticated" && needsUsername) {
      router.replace("/app/choose-username");
    } else if (status === "authenticated" && needsRole) {
      router.replace("/app/choose-role");
    }
  }, [status, needsUsername, needsRole, router]);

  if (status !== "authenticated" || needsUsername || needsRole) {
    return <BootScreen />;
  }

  return (
    <LiveProvider>
      <div
        className="app-frame min-h-dvh"
        data-nav-collapsed={navCollapsed ? "true" : undefined}
      >
        <Sidebar />
        <MobileTopBar />
        <main className="app-main min-h-dvh">{children}</main>
        <MobileBottomNav />
        <NetworkStatus />
      </div>
    </LiveProvider>
  );
}
