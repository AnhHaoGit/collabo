"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { RoleArt } from "@/components/auth/role-art";
import {
  CheckIcon,
  NetworkIcon,
  SparklesIcon,
  StoreIcon,
} from "@/components/icons";
import { ROLE_META, USER_ROLES, type UserRole } from "@/lib/validation";

const ROLE_ICONS = {
  kol: SparklesIcon,
  brand: StoreIcon,
  agency: NetworkIcon,
} as const;

export function RolePicker() {
  const { data: session, status, update } = useSession();
  const router = useRouter();
  const [picked, setPicked] = useState<UserRole | null>(null);
  const [pending, setPending] = useState<UserRole | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/app/login");
      return;
    }

    if (status === "authenticated") {
      if (session?.user?.needsUsername) {
        router.replace("/app/choose-username");
      } else if (session?.user?.role) {
        router.replace("/app");
      }
    }
  }, [status, session, router]);

  async function chooseRole(role: UserRole) {
    if (pending) {
      return;
    }

    setPending(role);
    setError(null);

    try {
      const response = await fetch("/api/auth/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setError(data.error ?? "We couldn't save your role. Please try again.");
        setPending(null);
        return;
      }

      await update().catch(() => null);
      router.replace("/app?welcome=signup");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setPending(null);
    }
  }

  return (
    <div className="mt-9">
      {error ? (
        <p role="alert" className="alert alert-error mb-5">
          {error}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        {USER_ROLES.map((role) => {
          const Icon = ROLE_ICONS[role];
          const meta = ROLE_META[role];
          const selected = picked === role;

          return (
            <button
              key={role}
              type="button"
              className="role-card"
              data-selected={selected}
              data-busy={pending !== null && !selected}
              aria-pressed={selected}
              onClick={() => setPicked(role)}
              disabled={pending !== null}
            >
              <span className="role-card-art">
                <RoleArt role={role} />
              </span>

              <span className="role-card-body">
                <span className="role-card-icon">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="role-card-title">{meta.label}</span>
                <span className="role-card-copy">{meta.description}</span>
              </span>

              <span className="role-card-check" aria-hidden>
                <CheckIcon className="h-3.5 w-3.5" />
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[12.5px] leading-relaxed text-ink-faint" aria-live="polite">
          {pending
            ? "Setting up your workspace…"
            : picked
              ? "Check your choice, then confirm it. You can still pick another one."
              : "Pick one. Nothing is saved until you confirm."}
        </p>
        <button
          type="button"
          className="btn btn-primary w-full shrink-0 sm:w-auto"
          disabled={!picked || pending !== null}
          onClick={() => picked && chooseRole(picked)}
        >
          {pending ? "Saving…" : picked ? `Choose ${ROLE_META[picked].label}` : "Choose"}
        </button>
      </div>
    </div>
  );
}
