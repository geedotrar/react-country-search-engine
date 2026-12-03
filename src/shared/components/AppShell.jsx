import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { Compass, GitCompareArrows, Globe2, Moon, Search, Sun, X } from "lucide-react";
import { useAppPreferences } from "../context/useAppPreferences";
import { useCountriesCatalog } from "../../features/countries/hooks/useCountriesCatalog";
import CommandPaletteModal from "../../features/countries/components/CommandPaletteModal";

function AppShell({ children }) {
  const location = useLocation();
  const { theme, toggleTheme, compareCodes, clearCompare } = useAppPreferences();
  const { data: catalog = [] } = useCountriesCatalog();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const selectedCompareNames = compareCodes
    .map((code) => catalog.find((c) => c.cca2 === code)?.name || code)
    .filter(Boolean);

  const showFloatingCompare = compareCodes.length > 0 && location.pathname !== "/compare";

  const navClass = ({ isActive }) =>
    `inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 sm:gap-2 sm:px-3 ${
      isActive
        ? "bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
    }`;

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-sky-600 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-5">
            <Link
              to="/"
              className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-1 py-1 text-base font-bold tracking-tight text-slate-900 focus-visible:outline-2 focus-visible:outline-sky-600 dark:text-white"
            >
              <Globe2 className="h-6 w-6 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <span>GeoScopes</span>
            </Link>

            <nav aria-label="Primary" className="flex items-center gap-1">
              <NavLink to="/" end className={navClass}>
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden xs:inline sm:inline">Explorer</span>
              </NavLink>
              <NavLink to="/compare" className={navClass}>
                <GitCompareArrows className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden xs:inline sm:inline">Compare</span>
                {compareCodes.length > 0 && (
                  <span className="tabular-nums rounded-full bg-sky-600 px-1.5 py-0.5 text-xs font-semibold text-white">
                    {compareCodes.length}
                  </span>
                )}
              </NavLink>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open quick search"
              className="inline-flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-sky-600 sm:px-3 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-slate-600"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Quick search</span>
              <kbd className="hidden rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-medium text-slate-500 md:inline dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              aria-pressed={theme === "dark"}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className={`mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 ${
          showFloatingCompare ? "pb-24" : ""
        }`}
      >
        {children}
      </main>

      {showFloatingCompare && (
        <aside
          aria-label="Comparison tray"
          className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Ready to compare ({compareCodes.length}/3)
              </p>
              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {selectedCompareNames.join(", ")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={clearCompare}
                aria-label="Clear comparison selection"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <Link
                to="/compare"
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
              >
                <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
                Open Compare
              </Link>
            </div>
          </div>
        </aside>
      )}

      <footer className="border-t border-slate-200 bg-white/60 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 dark:text-slate-400">
          <p>GeoScopes provides country demographics, geography, and comparison metrics.</p>
          <p>Press Ctrl+K anywhere to jump to a country.</p>
        </div>
      </footer>

      {paletteOpen && <CommandPaletteModal onClose={() => setPaletteOpen(false)} />}
    </div>
  );
}

export default AppShell;
