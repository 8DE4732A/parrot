"use client";

import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";
const KEY = "parrot-study-theme";
const EVENT = "parrot-study-theme-change";
let memoryTheme: Theme = "light";
function readTheme(): Theme {
  try {
    const theme = localStorage.getItem(KEY);
    if (theme === "dark" || theme === "light") return theme;
  } catch { /* storage may be disabled */ }
  return memoryTheme;
}
function subscribe(listener: () => void) {
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}
export function useStudyTheme() {
  const theme = useSyncExternalStore(subscribe, readTheme, () => "light" as Theme);
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    memoryTheme = next;
    try { localStorage.setItem(KEY, next); } catch { /* use session memory */ }
    window.dispatchEvent(new Event(EVENT));
  };
  return { theme, toggle };
}
