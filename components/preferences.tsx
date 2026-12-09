"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { dictionaries, type Dictionary, type Locale } from "@/lib/i18n";

export type Theme = "light" | "dark";

const THEME_KEY = "collabo-theme";
const LOCALE_KEY = "collabo-locale";

type PreferencesValue = {
  theme: Theme;
  locale: Locale;
  t: Dictionary;
  setTheme: (theme: Theme) => void;
  setLocale: (locale: Locale) => void;
};

const PreferencesContext = createContext<PreferencesValue | null>(null);

function isTheme(value: string | null): value is Theme {
  return value === "light" || value === "dark";
}

function isLocale(value: string | null): value is Locale {
  return value === "en" || value === "vi";
}

export function PreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [theme, setThemeState] = useState<Theme>("light");
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    const storedTheme = window.localStorage.getItem(THEME_KEY);
    const storedLocale = window.localStorage.getItem(LOCALE_KEY);

    if (isTheme(storedTheme)) {
      setThemeState(storedTheme);
    }

    if (isLocale(storedLocale)) {
      setLocaleState(storedLocale);
    }
  }, []);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    document.documentElement.dataset.theme = next;
    window.localStorage.setItem(THEME_KEY, next);
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    document.documentElement.lang = next;
    window.localStorage.setItem(LOCALE_KEY, next);
  }, []);

  const value = useMemo<PreferencesValue>(
    () => ({
      theme,
      locale,
      t: dictionaries[locale],
      setTheme,
      setLocale,
    }),
    [theme, locale, setTheme, setLocale],
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const context = useContext(PreferencesContext);

  if (!context) {
    throw new Error("usePreferences must be used inside PreferencesProvider");
  }

  return context;
}
