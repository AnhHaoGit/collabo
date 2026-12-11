"use client";

import { useEffect, useRef } from "react";
import { toast } from "react-toastify";

type Quality = "good" | "slow" | "offline";

const TOAST_ID = "network-status";
const SLOW_MS = 2500;
const CHECK_EVERY_MS = 20_000;
const CHECK_SOON_MS = 5_000;

/**
 * Watches the connection. Offline or slow: one sticky warning. Back to normal:
 * the warning turns into a short success message.
 */
export function NetworkStatus() {
  const quality = useRef<Quality>("good");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    function show(next: Quality) {
      const previous = quality.current;
      if (next === previous) return;
      quality.current = next;
      if (next === "good") {
        if (toast.isActive(TOAST_ID)) {
          toast.update(TOAST_ID, { render: "Connection is stable again.", type: "success", autoClose: 3000, closeButton: true, isLoading: false });
        } else {
          toast.success("Connection is stable again.", { toastId: `${TOAST_ID}-ok`, autoClose: 3000 });
        }
        return;
      }
      const text = next === "offline" ? "You're offline. Changes will be sent when you reconnect." : "Your connection is slow. Saving may take longer.";
      const options = { render: text, type: "warning" as const, autoClose: false as const, closeButton: true, isLoading: false };
      if (toast.isActive(TOAST_ID)) toast.update(TOAST_ID, options);
      else toast.warning(text, { toastId: TOAST_ID, autoClose: false });
    }

    async function check() {
      if (stopped) return;
      if (!navigator.onLine) {
        show("offline");
      } else {
        const started = performance.now();
        const controller = new AbortController();
        const abort = setTimeout(() => controller.abort(), 8000);
        try {
          const response = await fetch("/api/ping", { cache: "no-store", signal: controller.signal });
          const took = performance.now() - started;
          show(!response.ok && response.status !== 204 ? "slow" : took > SLOW_MS ? "slow" : "good");
        } catch {
          show(navigator.onLine ? "slow" : "offline");
        } finally {
          clearTimeout(abort);
        }
      }
      if (stopped) return;
      /* Check again soon while something is wrong, rarely when all is fine. */
      timer = setTimeout(() => void check(), quality.current === "good" ? CHECK_EVERY_MS : CHECK_SOON_MS);
    }

    function recheck() {
      clearTimeout(timer);
      void check();
    }

    function wentOffline() {
      clearTimeout(timer);
      show("offline");
      timer = setTimeout(() => void check(), CHECK_SOON_MS);
    }

    function onVisible() {
      if (document.visibilityState === "visible") recheck();
    }

    timer = setTimeout(() => void check(), 3000);
    window.addEventListener("online", recheck);
    window.addEventListener("offline", wentOffline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener("online", recheck);
      window.removeEventListener("offline", wentOffline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return null;
}
