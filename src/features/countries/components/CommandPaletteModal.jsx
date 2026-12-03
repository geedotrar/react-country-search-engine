import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Clock, Search, X } from "lucide-react";
import { useCountriesCatalog } from "../hooks/useCountriesCatalog";
import { useAppPreferences } from "../../../shared/context/useAppPreferences";
import { formatCompactNumber, isSafeHttpsUrl } from "../../../shared/lib/formatters";

function CommandPaletteModal({ onClose }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const { data: catalog = [] } = useCountriesCatalog();
  const { recentSearches, addRecentSearch } = useAppPreferences();

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const results = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return recentSearches
        .map((name) => catalog.find((c) => c.name === name))
        .filter(Boolean);
    }

    const prefix = [];
    const sub = [];
    for (const country of catalog) {
      const nameLower = country.name.toLowerCase();
      const capitalLower = country.capital.join(" ").toLowerCase();
      const codeLower = `${country.cca2} ${country.cca3}`.toLowerCase();

      if (nameLower.startsWith(trimmed) || codeLower.includes(trimmed)) {
        prefix.push(country);
      } else if (nameLower.includes(trimmed) || capitalLower.includes(trimmed)) {
        sub.push(country);
      }
    }
    return [...prefix, ...sub].slice(0, 8);
  }, [catalog, query, recentSearches]);

  const handleSelect = (country) => {
    addRecentSearch(country.name);
    onClose();
    navigate(`/country/${encodeURIComponent(country.name)}`);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }
    if (results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      const target = results[activeIndex];
      if (target) {
        handleSelect(target);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 px-4 pt-14 backdrop-blur-xs sm:pt-24"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick country search"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            maxLength={100}
            aria-label="Search country, capital, or ISO code"
            placeholder="Jump to a country, capital, or ISO code..."
            className="min-w-0 flex-1 bg-transparent text-base text-slate-900 placeholder-slate-400 outline-none dark:text-slate-100"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick search"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-sky-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {!query.trim() && results.length > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Recent searches
            </div>
          )}

          {results.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {query.trim()
                ? "No matching countries found."
                : "Start typing a country name, capital, or ISO code."}
            </p>
          ) : (
            <ul role="listbox" aria-label="Matching countries" className="space-y-1">
              {results.map((country, idx) => {
                const isActive = idx === activeIndex;
                const flagUrl = isSafeHttpsUrl(country.flag?.png)
                  ? country.flag.png
                  : isSafeHttpsUrl(country.flag?.svg)
                    ? country.flag.svg
                    : null;

                return (
                  <li key={country.cca2} role="option" aria-selected={isActive}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelect(country)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? "bg-sky-50 text-sky-900 dark:bg-sky-950/60 dark:text-sky-100"
                          : "text-slate-800 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {flagUrl ? (
                          <img
                            src={flagUrl}
                            alt=""
                            className="h-6 w-9 shrink-0 rounded border border-slate-200 object-cover dark:border-slate-700"
                          />
                        ) : (
                          <span className="h-6 w-9 shrink-0 rounded bg-slate-200 dark:bg-slate-700" />
                        )}
                        <div className="min-w-0">
                          <div className="truncate font-medium">{country.name}</div>
                          <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {country.capital[0] || "No capital"} in {country.region}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="tabular-nums hidden text-xs text-slate-500 sm:inline dark:text-slate-400">
                          {formatCompactNumber(country.population)}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {country.cca2}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
          <span>Use arrow keys to navigate and Enter to open</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}

export default CommandPaletteModal;
