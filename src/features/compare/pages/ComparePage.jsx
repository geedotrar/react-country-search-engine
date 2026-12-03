import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Award, GitCompareArrows, Plus, Trash2, X } from "lucide-react";
import { useCountriesCatalog } from "../../countries/hooks/useCountriesCatalog";
import { useAppPreferences } from "../../../shared/context/useAppPreferences";
import {
  computeDensity,
  formatArea,
  formatDensity,
  formatNumber,
  isSafeHttpsUrl,
} from "../../../shared/lib/formatters";

function MetricBar({ value, maxValue, isLeader }) {
  const pct = maxValue > 0 && typeof value === "number" ? Math.max(4, (value / maxValue) * 100) : 0;
  return (
    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
      <div
        className={`h-full rounded-full transition-all ${
          isLeader ? "bg-sky-600 dark:bg-sky-400" : "bg-slate-400 dark:bg-slate-600"
        }`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function ComparePage() {
  const { data: catalog = [], isLoading } = useCountriesCatalog();
  const { compareCodes, toggleCompare, clearCompare } = useAppPreferences();
  const [selectedToAdd, setSelectedToAdd] = useState("");

  const selectedCountries = useMemo(
    () =>
      compareCodes
        .map((code) => catalog.find((country) => country.cca2 === code))
        .filter(Boolean),
    [catalog, compareCodes]
  );

  const availableCountries = useMemo(
    () => catalog.filter((country) => !compareCodes.includes(country.cca2)),
    [catalog, compareCodes]
  );

  const maxPopulation = Math.max(...selectedCountries.map((c) => c.population || 0), 0);
  const maxArea = Math.max(...selectedCountries.map((c) => c.areaKm2 || 0), 0);
  const maxDensity = Math.max(
    ...selectedCountries.map((c) => computeDensity(c.population, c.areaKm2) || 0),
    0
  );

  const handleAddCountry = (code) => {
    if (!code) return;
    toggleCompare(code);
    setSelectedToAdd("");
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Compare countries
          </h1>
          <p className="mt-1.5 max-w-2xl text-base text-slate-600 dark:text-slate-400">
            Select up to 3 countries to compare population, land area, population density, coastline status, languages, and currencies side by side.
          </p>
        </div>

        {selectedCountries.length > 0 && (
          <button
            type="button"
            onClick={clearCompare}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear selection
          </button>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-1 items-center gap-2">
          <label htmlFor="compare-add-country" className="sr-only">
            Add a country to compare
          </label>
          <select
            id="compare-add-country"
            disabled={isLoading || selectedCountries.length >= 3}
            value={selectedToAdd}
            onChange={(e) => handleAddCountry(e.target.value)}
            className="min-h-[44px] flex-1 cursor-pointer rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 outline-none focus:border-sky-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="">
              {selectedCountries.length >= 3
                ? "Maximum 3 countries selected"
                : "Add a country to compare..."}
            </option>
            {availableCountries.map((country) => (
              <option key={country.cca2} value={country.cca2}>
                {country.name} ({country.region})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedCountries.map((country) => (
            <span
              key={country.cca2}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-1.5 text-sm font-medium text-sky-800 dark:bg-sky-950/60 dark:text-sky-200"
            >
              {country.name}
              <button
                type="button"
                onClick={() => toggleCompare(country.cca2)}
                aria-label={`Remove ${country.name}`}
                className="cursor-pointer rounded p-0.5 hover:bg-sky-200/60 dark:hover:bg-sky-900"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      </section>

      {selectedCountries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center sm:p-12 dark:border-slate-800 dark:bg-slate-900">
          <GitCompareArrows className="mx-auto mb-3 h-10 w-10 text-slate-400" aria-hidden="true" />
          <p className="text-base font-medium text-slate-900 dark:text-white">
            No countries selected yet
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Choose countries from the selector above, click Compare on any card in Explorer, or load a sample comparison.
          </p>
          {catalog.length >= 3 && (
            <button
              type="button"
              onClick={() => {
                catalog.slice(0, 3).forEach((item) => toggleCompare(item.cca2));
              }}
              className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Load 3 sample countries
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {selectedCountries.map((country) => {
            const flagSrc = isSafeHttpsUrl(country.flag?.png)
              ? country.flag.png
              : isSafeHttpsUrl(country.flag?.svg)
                ? country.flag.svg
                : null;
            const density = computeDensity(country.population, country.areaKm2);
            const isPopLeader = selectedCountries.length > 1 && country.population === maxPopulation;
            const isAreaLeader = selectedCountries.length > 1 && country.areaKm2 === maxArea;
            const isDensityLeader = selectedCountries.length > 1 && density === maxDensity;

            return (
              <article
                key={country.cca2}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <Link
                    to={`/country/${encodeURIComponent(country.name)}`}
                    className="flex min-w-0 cursor-pointer items-center gap-3 hover:text-sky-700 dark:hover:text-sky-400"
                  >
                    {flagSrc && (
                      <img
                        src={flagSrc}
                        alt=""
                        className="h-10 w-15 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                      />
                    )}
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-bold text-slate-900 dark:text-white">
                        {country.name}
                      </h2>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {country.region} ({country.capital[0] || "No capital"})
                      </p>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleCompare(country.cca2)}
                    aria-label={`Remove ${country.name} from comparison`}
                    className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <dl className="mt-5 space-y-4 text-sm">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                        Population
                        {isPopLeader && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-sky-50 px-1.5 py-0.5 text-xs font-medium text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                            <Award className="h-3 w-3" aria-hidden="true" />
                            Highest
                          </span>
                        )}
                      </dt>
                      <dd className="tabular-nums font-semibold text-slate-900 dark:text-white">
                        {formatNumber(country.population)}
                      </dd>
                    </div>
                    <MetricBar
                      value={country.population}
                      maxValue={maxPopulation}
                      isLeader={isPopLeader}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                        Area
                        {isAreaLeader && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-sky-50 px-1.5 py-0.5 text-xs font-medium text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                            <Award className="h-3 w-3" aria-hidden="true" />
                            Largest
                          </span>
                        )}
                      </dt>
                      <dd className="tabular-nums font-semibold text-slate-900 dark:text-white">
                        {formatArea(country.areaKm2)}
                      </dd>
                    </div>
                    <MetricBar
                      value={country.areaKm2 || 0}
                      maxValue={maxArea}
                      isLeader={isAreaLeader}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                        Density
                        {isDensityLeader && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-sky-50 px-1.5 py-0.5 text-xs font-medium text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                            <Award className="h-3 w-3" aria-hidden="true" />
                            Highest
                          </span>
                        )}
                      </dt>
                      <dd className="tabular-nums font-semibold text-slate-900 dark:text-white">
                        {formatDensity(country.population, country.areaKm2)}
                      </dd>
                    </div>
                    <MetricBar
                      value={density || 0}
                      maxValue={maxDensity}
                      isLeader={isDensityLeader}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <div>
                      <dt className="text-xs text-slate-500 dark:text-slate-400">Calling Code</dt>
                      <dd className="tabular-nums mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                        {country.callingCodes[0] ? `+${country.callingCodes[0]}` : "N/A"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500 dark:text-slate-400">Coastline</dt>
                      <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                        {country.landlocked ? "Landlocked" : "Coastal"}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-xs text-slate-500 dark:text-slate-400">Currency</dt>
                      <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                        {country.currencies
                          .map((c) => `${c.code} (${c.name})`)
                          .join(", ") || "N/A"}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-xs text-slate-500 dark:text-slate-400">Languages</dt>
                      <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                        {country.languages.join(", ") || "N/A"}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-xs text-slate-500 dark:text-slate-400">Timezones</dt>
                      <dd className="tabular-nums mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                        {country.timezones.join(", ") || "N/A"}
                      </dd>
                    </div>
                  </div>
                </dl>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default ComparePage;
