"use client";

import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { usePreferences } from "@/components/preferences";

export function ToastHost() {
  const { theme } = usePreferences();

  return (
    <ToastContainer
      position="top-right"
      autoClose={4200}
      newestOnTop
      closeOnClick
      pauseOnHover
      draggable
      theme={theme}
      toastClassName="collabo-toast"
      progressClassName="collabo-toast-progress"
      style={{ zIndex: 100 }}
    />
  );
}
