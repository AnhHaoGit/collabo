"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect } from "react";
import { Sidebar } from "@/components/sidebar";

function BootScreen() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="flex items-center gap-3 text-[13px] text-ink-soft">
        <span className="h-2 w-2 animate-pulse rounded-full bg-sage" />
        Loading your workspace…
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const needsUsername = Boolean(session?.user?.needsUsername);
  const needsRole = Boolean(session?.user?.needsRole);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    } else if (status === "authenticated" && needsUsername) {
      router.replace("/choose-username");
    } else if (status === "authenticated" && needsRole) {
      router.replace("/choose-role");
    }
  }, [status, needsUsername, needsRole, router]);

  if (status !== "authenticated" || needsUsername || needsRole) {
    return <BootScreen />;
  }

  return (
    <div className="min-h-dvh">
      <Sidebar />
      <main className="min-h-dvh pl-[84px] lg:pl-[296px]">{children}</main>
    </div>
  );
}
