import { useCallback, useEffect, useMemo } from "react";
import { useLocalStorageState } from "../hooks/useLocalStorageState";
import { AppPreferencesContext } from "./useAppPreferences";

function getInitialTheme() {
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

export function AppPreferencesProvider({ children }) {
  const [theme, setTheme] = useLocalStorageState("geoscopes_theme", getInitialTheme);
  const [bookmarks, setBookmarks] = useLocalStorageState("geoscopes_bookmarks", []);
  const [compareCodes, setCompareCodes] = useLocalStorageState("geoscopes_compare", []);
  const [recentSearches, setRecentSearches] = useLocalStorageState("geoscopes_recent_searches", []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, [setTheme]);

  const toggleBookmark = useCallback(
    (cca2) => {
      if (!cca2) return;
      setBookmarks((prev) =>
        prev.includes(cca2) ? prev.filter((code) => code !== cca2) : [...prev, cca2]
      );
    },
    [setBookmarks]
  );

  const toggleCompare = useCallback(
    (cca2) => {
      if (!cca2) return;
      setCompareCodes((prev) => {
        if (prev.includes(cca2)) {
          return prev.filter((code) => code !== cca2);
        }
        if (prev.length >= 3) {
          return [...prev.slice(1), cca2];
        }
        return [...prev, cca2];
      });
    },
    [setCompareCodes]
  );

  const clearCompare = useCallback(() => {
    setCompareCodes([]);
  }, [setCompareCodes]);

  const addRecentSearch = useCallback(
    (name) => {
      if (typeof name !== "string" || !name.trim()) return;
      const trimmed = name.trim();
      setRecentSearches((prev) => [trimmed, ...prev.filter((item) => item !== trimmed)].slice(0, 6));
    },
    [setRecentSearches]
  );

  const value = useMemo(
    () => ({
      theme,
      toggleTheme,
      bookmarks,
      toggleBookmark,
      compareCodes,
      toggleCompare,
      clearCompare,
      recentSearches,
      addRecentSearch,
    }),
    [
      theme,
      toggleTheme,
      bookmarks,
      toggleBookmark,
      compareCodes,
      toggleCompare,
      clearCompare,
      recentSearches,
      addRecentSearch,
    ]
  );

  return <AppPreferencesContext.Provider value={value}>{children}</AppPreferencesContext.Provider>;
}
