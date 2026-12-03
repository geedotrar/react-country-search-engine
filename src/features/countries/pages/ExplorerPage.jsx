import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowUpDown, Globe, Mountain, RefreshCw, Ruler, Search, Star, Users, X } from "lucide-react";
import { useCountriesCatalog } from "../hooks/useCountriesCatalog";
import { getApiErrorMessage } from "../api/countriesClient";
import CountryCard from "../components/CountryCard";
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue";
import { useAppPreferences } from "../../../shared/context/useAppPreferences";
import { computeDensity, formatCompactNumber } from "../../../shared/lib/formatters";

const REGIONS = ["All", "Africa", "Americas", "Asia", "Europe", "Oceania", "Antarctic"];
const PAGE_SIZE = 24;
const FEATURED_NAMES = ["Indonesia", "Japan", "Switzerland", "Brazil", "United States"];

function ExplorerSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, index) => (
        <div
          key={index}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="aspect-[3/2] w-full animate-pulse bg-slate-200 dark:bg-slate-800" />
          <div className="space-y-3 p-4">
            <div className="h-5 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="grid grid-cols-3 gap-2 pt-2">
              <div className="h-8 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
              <div className="h-8 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
              <div className="h-8 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function ExplorerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { bookmarks } = useAppPreferences();
  const { data: catalog = [], isLoading, isError, error, refetch, isFetching } = useCountriesCatalog();

  const urlQuery = searchParams.get("q") || "";
  const activeRegion = searchParams.get("region") || "All";
  const activeSort = searchParams.get("sort") || "name";
  const onlyLandlocked = searchParams.get("landlocked") === "1";
  const onlySaved = searchParams.get("saved") === "1";

  const [inputValue, setInputValue] = useState(urlQuery);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const debouncedInput = useDebouncedValue(inputValue, 180);

  useEffect(() => {
    const trimmed = debouncedInput.trim();
    const current = searchParams.get("q") || "";
    if (trimmed === current) return;

    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (trimmed) {
          next.set("q", trimmed);
        } else {
          next.delete("q");
        }
        return next;
      },
      { replace: true }
    );
  }, [debouncedInput, searchParams, setSearchParams]);

  const updateParam = (key, value) => {
    setVisibleCount(PAGE_SIZE);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (!value || value === "All" || value === "name") {
          next.delete(key);
        } else {
          next.set(key, value);
        }
        return next;
      },
      { replace: true }
    );
  };

  const resetAllFilters = () => {
    setInputValue("");
    setVisibleCount(PAGE_SIZE);
    setSearchParams({}, { replace: true });
  };

  const filteredCountries = useMemo(() => {
    const queryLower = debouncedInput.trim().toLowerCase();

    const list = catalog.filter((country) => {
      if (activeRegion !== "All" && country.region !== activeRegion) {
        return false;
      }
      if (onlyLandlocked && !country.landlocked) {
        return false;
      }
      if (onlySaved && !bookmarks.includes(country.cca2)) {
        return false;
      }
      if (queryLower) {
        const matchName = country.name.toLowerCase().includes(queryLower);
        const matchOfficial = country.officialName.toLowerCase().includes(queryLower);
        const matchCapital = country.capital.some((cap) => cap.toLowerCase().includes(queryLower));
        const matchCode =
          country.cca2.toLowerCase() === queryLower || country.cca3.toLowerCase() === queryLower;
        const matchCurrency = country.currencies.some(
          (c) =>
            c.code.toLowerCase().includes(queryLower) ||
            c.name.toLowerCase().includes(queryLower)
        );
        const matchLanguage = country.languages.some((l) => l.toLowerCase().includes(queryLower));
        if (
          !matchName &&
          !matchOfficial &&
          !matchCapital &&
          !matchCode &&
          !matchCurrency &&
          !matchLanguage
        ) {
          return false;
        }
      }
      return true;
    });

    const sorted = [...list];
    if (activeSort === "population") {
      sorted.sort((a, b) => b.population - a.population);
    } else if (activeSort === "area") {
      sorted.sort((a, b) => (b.areaKm2 ?? -1) - (a.areaKm2 ?? -1));
    } else if (activeSort === "density") {
      sorted.sort(
        (a, b) =>
          (computeDensity(b.population, b.areaKm2) ?? -1) -
          (computeDensity(a.population, a.areaKm2) ?? -1)
      );
    } else {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    }

    return sorted;
  }, [catalog, debouncedInput, activeRegion, onlyLandlocked, onlySaved, bookmarks, activeSort]);

  const featuredCountries = useMemo(
    () =>
      FEATURED_NAMES.map((name) => catalog.find((item) => item.name === name)).filter(Boolean),
    [catalog]
  );

  const summaryStats = useMemo(() => {
    let totalPop = 0;
    let totalArea = 0;
    let landlockedCount = 0;
    for (const item of filteredCountries) {
      totalPop += item.population || 0;
      totalArea += item.areaKm2 || 0;
      if (item.landlocked) landlockedCount += 1;
    }
    return { totalPop, totalArea, landlockedCount };
  }, [filteredCountries]);

  const visibleCountries = filteredCountries.slice(0, visibleCount);
  const hasMore = visibleCount < filteredCountries.length;
  const hasActiveFilters =
    Boolean(debouncedInput.trim()) ||
    activeRegion !== "All" ||
    onlyLandlocked ||
    onlySaved ||
    activeSort !== "name";

  return (
    <div className="space-y-6">
      <section className="space-y-5 border-b border-slate-200 pb-6 dark:border-slate-800">
        <div className="max-w-3xl">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            World Country Reference
          </h1>
          <p className="mt-2 text-base text-slate-600 dark:text-slate-400">
            Browse verified data on countries and territories. Search by name, capital, language, ISO code, or currency, open any card for full geographic details, or select up to 3 countries to compare side by side.
          </p>
        </div>

        {!isLoading && !isError && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Globe className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                Countries shown
              </div>
              <p className="tabular-nums mt-1.5 text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
                {filteredCountries.length}
                <span className="ml-1 text-sm font-normal text-slate-500 dark:text-slate-400">
                  / {catalog.length}
                </span>
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Users className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                Combined population
              </div>
              <p className="tabular-nums mt-1.5 text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
                {formatCompactNumber(summaryStats.totalPop)}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Ruler className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                Total land area
              </div>
              <p className="tabular-nums mt-1.5 text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
                {formatCompactNumber(summaryStats.totalArea)} km²
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Mountain className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                Landlocked nations
              </div>
              <p className="tabular-nums mt-1.5 text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
                {summaryStats.landlockedCount}
              </p>
            </div>
          </div>
        )}

        {!isLoading && !isError && featuredCountries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-slate-500 dark:text-slate-400">Quick examples:</span>
            {featuredCountries.map((item) => (
              <Link
                key={item.cca2}
                to={`/country/${encodeURIComponent(item.name)}`}
                className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 transition-colors hover:border-sky-400 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-sky-400"
              >
                {item.name}
              </Link>
            ))}
          </div>
        )}
      </section>

      <section aria-label="Search and filters" className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <label htmlFor="country-search-input" className="sr-only">
              Search country name, capital, language, ISO code, or currency
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="country-search-input"
              type="text"
              maxLength={100}
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Search country, capital, language, ISO code, or currency..."
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-11 pr-10 text-base text-slate-900 placeholder-slate-400 outline-none transition-colors focus:border-sky-600 focus:ring-2 focus:ring-sky-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-sky-400"
            />
            {inputValue && (
              <button
                type="button"
                onClick={() => {
                  setInputValue("");
                  updateParam("q", "");
                }}
                aria-label="Clear search query"
                className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-sky-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={() => updateParam("landlocked", onlyLandlocked ? "" : "1")}
              aria-pressed={onlyLandlocked}
              title="Show only countries with no direct sea access"
              className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                onlyLandlocked
                  ? "border-teal-600 bg-teal-600 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              }`}
            >
              <Mountain className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Landlocked</span>
            </button>

            <button
              type="button"
              onClick={() => updateParam("saved", onlySaved ? "" : "1")}
              aria-pressed={onlySaved}
              title="Show only countries you saved"
              className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                onlySaved
                  ? "border-amber-500 bg-amber-500 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              }`}
            >
              <Star className={`h-4 w-4 shrink-0 ${onlySaved ? "fill-current" : ""}`} aria-hidden="true" />
              <span>Saved</span>
              {bookmarks.length > 0 && (
                <span className="tabular-nums rounded-full bg-slate-900/10 px-1.5 py-0.5 text-xs dark:bg-white/15">
                  {bookmarks.length}
                </span>
              )}
            </button>

            <div className="relative col-span-2 flex items-center sm:col-span-1">
              <label htmlFor="sort-countries" className="sr-only">
                Sort countries
              </label>
              <ArrowUpDown
                className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <select
                id="sort-countries"
                value={activeSort}
                onChange={(e) => updateParam("sort", e.target.value)}
                className="min-h-[44px] w-full cursor-pointer rounded-xl border border-slate-300 bg-white pl-9 pr-8 text-sm font-medium text-slate-700 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="name">Sort: Name (A-Z)</option>
                <option value="population">Sort: Largest Population</option>
                <option value="area">Sort: Largest Area</option>
                <option value="density">Sort: Highest Density</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by region">
          {REGIONS.map((region) => {
            const active = activeRegion === region;
            return (
              <button
                key={region}
                type="button"
                onClick={() => updateParam("region", region)}
                aria-pressed={active}
                className={`min-h-[40px] cursor-pointer rounded-xl px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  active
                    ? "bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                {region}
              </button>
            );
          })}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="ml-auto min-h-[40px] cursor-pointer rounded-xl px-3 py-1.5 text-sm font-medium text-sky-700 hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-sky-600 dark:text-sky-400 dark:hover:bg-sky-950/50"
            >
              Reset filters
            </button>
          )}
        </div>
      </section>

      {isLoading ? (
        <ExplorerSkeleton />
      ) : isError ? (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-xs dark:border-red-900/50 dark:bg-slate-900"
        >
          <p className="text-base font-medium text-red-600 dark:text-red-400">
            {getApiErrorMessage(error)}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : filteredCountries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">
            No countries match your current filters.
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Adjust your search term or clear active filters to view all countries.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
            >
              Clear all filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleCountries.map((country) => (
              <CountryCard key={country.cca2} country={country} />
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="min-h-[44px] cursor-pointer rounded-xl border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-800 shadow-xs transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                Show more ({filteredCountries.length - visibleCountries.length} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default ExplorerPage;
