"use client";

import { useEffect, useState } from "react";

const COOKIE = "deliup_theme";

export function readThemeCookie(): "light" | "dark" | "system" | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|; )deliup_theme=([^;]+)/);
  const value = match?.[1];
  if (value === "light" || value === "dark" || value === "system") return value;
  return null;
}

export function applyTheme(theme: "light" | "dark" | "system") {
  const resolved =
    theme === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : theme;
  document.documentElement.classList.toggle("dark", resolved === "dark");
  document.cookie = `${COOKIE}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`;
  return resolved;
}

export function useTheme(defaultTheme: "light" | "system" = "light") {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const stored = readThemeCookie() ?? defaultTheme;
    const resolved = applyTheme(stored);
    setTheme(resolved);
  }, [defaultTheme]);

  return {
    theme,
    setTheme: (next: "light" | "dark") => {
      applyTheme(next);
      setTheme(next);
    },
  };
}
