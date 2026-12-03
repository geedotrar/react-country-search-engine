import { Link } from "react-router";
import { Check, GitCompareArrows, MapPin, Star } from "lucide-react";
import { useAppPreferences } from "../../../shared/context/useAppPreferences";
import {
  formatArea,
  formatCompactNumber,
  isSafeHttpsUrl,
} from "../../../shared/lib/formatters";

function CountryCard({ country }) {
  const { bookmarks, toggleBookmark, compareCodes, toggleCompare, addRecentSearch } =
    useAppPreferences();

  const isBookmarked = bookmarks.includes(country.cca2);
  const isCompared = compareCodes.includes(country.cca2);

  const flagSrc = isSafeHttpsUrl(country.flag?.png)
    ? country.flag.png
    : isSafeHttpsUrl(country.flag?.svg)
      ? country.flag.svg
      : null;

  const detailPath = `/country/${encodeURIComponent(country.name)}`;
  const primaryCurrency = country.currencies[0]
    ? `${country.currencies[0].code}${country.currencies[0].symbol ? ` (${country.currencies[0].symbol})` : ""}`
    : "N/A";
  const primaryCallingCode = country.callingCodes[0] ? `+${country.callingCodes[0]}` : "N/A";

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-colors hover:border-sky-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-700">
      <Link
        to={detailPath}
        onClick={() => addRecentSearch(country.name)}
        className="block cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-sky-600"
      >
        <div className="relative aspect-[3/2] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
          {flagSrc ? (
            <img
              src={flagSrc}
              alt={country.flag?.alt || `${country.name} flag`}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              No flag
            </div>
          )}
          <span className="absolute left-2.5 top-2.5 rounded-md bg-slate-900/75 px-2 py-0.5 text-xs font-medium text-white backdrop-blur-xs">
            {country.region}
          </span>
          <span className="absolute right-2.5 top-2.5 rounded-md bg-slate-900/75 px-2 py-0.5 text-xs font-medium text-white backdrop-blur-xs">
            {country.cca2}
          </span>
        </div>

        <div className="p-4 pb-3">
          <h2 className="line-clamp-1 text-lg font-semibold text-slate-900 group-hover:text-sky-700 dark:text-slate-100 dark:group-hover:text-sky-400">
            {country.name}
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span className="truncate">
              {country.capital.length > 0 ? country.capital[0] : "No capital"}
            </span>
          </p>
          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
            {country.subregion !== "N/A" ? country.subregion : country.region}
          </p>

          <dl className="mt-3.5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Population</dt>
              <dd className="tabular-nums mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                {formatCompactNumber(country.population)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Area</dt>
              <dd className="tabular-nums mt-0.5 truncate font-semibold text-slate-900 dark:text-slate-100">
                {formatArea(country.areaKm2)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Currency</dt>
              <dd className="mt-0.5 truncate font-semibold text-slate-900 dark:text-slate-100">
                {primaryCurrency}
              </dd>
            </div>
          </dl>
        </div>
      </Link>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-2 dark:border-slate-800">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            title={country.landlocked ? "Landlocked (no direct sea access)" : "Coastal access"}
            className={`rounded-lg px-2 py-1 text-xs font-medium ${country.landlocked
                ? "bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300"
                : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
          >
            {country.landlocked ? "Landlocked" : "Coastal"}
          </span>
          <span className="tabular-nums hidden text-xs text-slate-500 sm:inline dark:text-slate-400">
            {primaryCallingCode}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => toggleCompare(country.cca2)}
            aria-pressed={isCompared}
            aria-label={isCompared ? `Remove ${country.name} from compare` : `Compare ${country.name}`}
            title={isCompared ? "Selected for compare" : "Add to compare (max 3)"}
            className={`inline-flex h-10 min-w-[40px] cursor-pointer items-center justify-center gap-1 rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${isCompared
                ? "bg-sky-600 text-white hover:bg-sky-700"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
          >
            {isCompared ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isCompared ? "Added" : "Compare"}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleBookmark(country.cca2)}
            aria-pressed={isBookmarked}
            aria-label={isBookmarked ? `Remove ${country.name} from saved` : `Save ${country.name}`}
            title={isBookmarked ? "Saved to watchlist" : "Save country"}
            className={`inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${isBookmarked
                ? "bg-amber-50 text-amber-600 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-400"
                : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              }`}
          >
            <Star className={`h-4 w-4 ${isBookmarked ? "fill-current" : ""}`} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

export default CountryCard;
