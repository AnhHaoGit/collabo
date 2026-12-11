"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

/* ------------------------------------------------------------------ */
/* Collapsed navigation (sidebar on desktop, bottom bar on phones)     */
/* ------------------------------------------------------------------ */

const NAV_KEY = "collabo-nav-collapsed";
const NAV_EVENT = "collabo:nav-collapsed";

function readCollapsed() {
  try {
    return localStorage.getItem(NAV_KEY) === "1";
  } catch {
    return false;
  }
}

function subscribeCollapsed(callback: () => void) {
  window.addEventListener(NAV_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(NAV_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

/** Remembered per browser, shared by the sidebar, bottom bar and shell. */
export function useNavCollapsed() {
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);

  const setCollapsed = useCallback((next: boolean) => {
    try {
      localStorage.setItem(NAV_KEY, next ? "1" : "0");
    } catch {
      /* private mode: state just won't persist */
    }
    window.dispatchEvent(new Event(NAV_EVENT));
  }, []);

  return [collapsed, setCollapsed] as const;
}

/* ------------------------------------------------------------------ */
/* On-screen keyboard / visual viewport                                */
/* ------------------------------------------------------------------ */

function isEditable(element: Element | null) {
  if (!element) return false;
  if (element instanceof HTMLTextAreaElement) return !element.readOnly;
  if (element instanceof HTMLInputElement) {
    return !["button", "checkbox", "radio", "range", "submit", "reset", "file", "color", "hidden"].includes(element.type);
  }
  return (element as HTMLElement).isContentEditable === true;
}

/**
 * Publishes the visible viewport to CSS so phone layouts can sit right on top
 * of the keyboard (iOS never shrinks the layout viewport for it):
 *   --vvh       visible height in px
 *   --vv-top    how far iOS scrolled the visual viewport
 *   html[data-keyboard="open"] while a text field has the keyboard up
 */
export function useViewportVars() {
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    let tallest = viewport?.height ?? window.innerHeight;
    let width = window.innerWidth;
    let frame = 0;

    function apply() {
      frame = 0;
      const height = viewport?.height ?? window.innerHeight;
      if (window.innerWidth !== width) {
        // Rotation: start measuring the full height again.
        width = window.innerWidth;
        tallest = height;
      }
      tallest = Math.max(tallest, height, window.innerHeight);
      const keyboard = isEditable(document.activeElement) && tallest - height > 120;
      root.style.setProperty("--vvh", `${Math.round(height)}px`);
      root.style.setProperty("--vv-top", `${Math.round(viewport?.offsetTop ?? 0)}px`);
      if (keyboard) root.dataset.keyboard = "open";
      else delete root.dataset.keyboard;
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(apply);
    }

    // Focus changes fire before the keyboard animates; re-check shortly after.
    function onFocusChange() {
      schedule();
      window.setTimeout(schedule, 350);
    }

    apply();
    viewport?.addEventListener("resize", schedule);
    viewport?.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    document.addEventListener("focusin", onFocusChange);
    document.addEventListener("focusout", onFocusChange);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", schedule);
      viewport?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("focusin", onFocusChange);
      document.removeEventListener("focusout", onFocusChange);
      root.style.removeProperty("--vvh");
      root.style.removeProperty("--vv-top");
      delete root.dataset.keyboard;
    };
  }, []);
}
