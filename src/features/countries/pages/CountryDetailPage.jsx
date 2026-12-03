import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  Check,
  Clock,
  ExternalLink,
  GitCompareArrows,
  Globe,
  MapPin,
  Phone,
  RefreshCw,
  Ruler,
  Star,
  Users,
} from "lucide-react";
import { useCountriesCatalog } from "../hooks/useCountriesCatalog";
import { getApiErrorMessage } from "../api/countriesClient";
import { useAppPreferences } from "../../../shared/context/useAppPreferences";
import {
  formatArea,
  formatDensity,
  formatNumber,
  getCountryLocalTime,
  haversineDistanceKm,
  isSafeHttpsUrl,
} from "../../../shared/lib/formatters";

function buildCountrySummary(country) {
  const geoType = country.landlocked ? "landlocked country" : "coastal country";
  const areaLabel =
    typeof country.areaKm2 === "number" ? ` across ${formatArea(country.areaKm2)}` : "";
  const locationLabel =
    country.subregion && country.subregion !== "N/A" ? country.subregion : country.region;
  const capitalPart =
    country.capital.length > 0 ? ` Its capital is ${country.capital.join(", ")}` : "";
  const languagePart =
    country.languages.length > 0
      ? `${capitalPart ? ", and" : " Its"} primary spoken ${
          country.languages.length === 1 ? "language is" : "languages include"
        } ${country.languages.slice(0, 3).join(", ")}.`
      : capitalPart
        ? "."
        : "";

  return `${country.name} is a ${geoType} in ${locationLabel} with a population of ${formatNumber(
    country.population
  )}${areaLabel}.${capitalPart}${languagePart}`;
}

function CountryDetailPage() {
  const { countryName } = useParams();
  const decodedName = countryName ? decodeURIComponent(countryName) : "";
  return <CountryDetailView key={decodedName} decodedName={decodedName} />;
}

function CountryDetailView({ decodedName }) {
  const navigate = useNavigate();

  const { data: catalog = [], isLoading, isError, error, refetch } = useCountriesCatalog();
  const { bookmarks, toggleBookmark, compareCodes, toggleCompare, addRecentSearch } =
    useAppPreferences();

  const [selectedTimezone, setSelectedTimezone] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [showCallingCountries, setShowCallingCountries] = useState(false);
  const [showCurrencyCountries, setShowCurrencyCountries] = useState(false);
  const [distanceTargetCode, setDistanceTargetCode] = useState("");

  const country = useMemo(() => {
    const targetLower = decodedName.trim().toLowerCase();
    if (!targetLower) return null;
    return catalog.find((item) => item.name.toLowerCase() === targetLower) || null;
  }, [catalog, decodedName]);

  const activeTimezone = useMemo(() => {
    if (!country?.timezones?.length) return "";
    if (selectedTimezone && country.timezones.includes(selectedTimezone)) {
      return selectedTimezone;
    }
    return country.timezones[0];
  }, [country, selectedTimezone]);

  useEffect(() => {
    if (country) {
      addRecentSearch(country.name);
    }
  }, [country, addRecentSearch]);

  useEffect(() => {
    if (!activeTimezone) return;
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, [activeTimezone]);

  const neighborCountries = useMemo(() => {
    if (!country?.borders?.length) return [];
    const byAlpha3 = new Map(catalog.map((item) => [item.cca3, item]));
    return country.borders.map((code) => byAlpha3.get(code)).filter(Boolean);
  }, [catalog, country]);

  const callingCodeCountries = useMemo(() => {
    const primary = country?.callingCodes?.[0];
    if (!primary) return [];
    return catalog.filter((item) => item.callingCodes.includes(primary));
  }, [catalog, country]);

  const currencyCountries = useMemo(() => {
    const primary = country?.currencies?.[0]?.code;
    if (!primary) return [];
    return catalog.filter((item) => item.currencies.some((c) => c.code === primary));
  }, [catalog, country]);

  const distanceResult = useMemo(() => {
    if (!country?.latlng || !distanceTargetCode) return null;
    const target = catalog.find((item) => item.cca2 === distanceTargetCode);
    if (!target?.latlng) return null;
    const km = haversineDistanceKm(country.latlng, target.latlng);
    if (km === null) return null;
    return {
      targetName: target.name,
      km: Math.round(km),
      miles: Math.round(km * 0.621371),
    };
  }, [catalog, country, distanceTargetCode]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-36 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-44 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="mx-auto my-12 max-w-md rounded-2xl border border-red-200 bg-white p-8 text-center dark:border-red-900/50 dark:bg-slate-900"
      >
        <p className="text-base font-medium text-red-600 dark:text-red-400">
          {getApiErrorMessage(error)}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </button>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Back to Explorer
          </button>
        </div>
      </div>
    );
  }

  if (!country) {
    return (
      <div
        role="alert"
        className="mx-auto my-12 max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900"
      >
        <p className="text-lg font-semibold text-slate-900 dark:text-white">
          Country data not found.
        </p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          No country matched "{decodedName}".
        </p>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Explorer
        </button>
      </div>
    );
  }

  const isBookmarked = bookmarks.includes(country.cca2);
  const isCompared = compareCodes.includes(country.cca2);
  const flagSrc = isSafeHttpsUrl(country.flag?.png)
    ? country.flag.png
    : isSafeHttpsUrl(country.flag?.svg)
      ? country.flag.svg
      : null;
  const localTime = activeTimezone ? getCountryLocalTime(activeTimezone, now) : null;
  const primaryCallingCode = country.callingCodes[0] ? `+${country.callingCodes[0]}` : "N/A";
  const currencySummary =
    country.currencies.length > 0
      ? country.currencies
          .map((c) => `${c.code} (${c.name}${c.symbol ? `, ${c.symbol}` : ""})`)
          .join(", ")
      : "N/A";
  const latLong =
    Array.isArray(country.latlng) && country.latlng.length >= 2
      ? `${country.latlng[0].toFixed(2)}, ${country.latlng[1].toFixed(2)}`
      : "N/A";
  const mapUrl = isSafeHttpsUrl(country.links?.googleMaps)
    ? country.links.googleMaps
    : isSafeHttpsUrl(country.links?.openStreetMaps)
      ? country.links.openStreetMaps
      : null;
  const wikiUrl = isSafeHttpsUrl(country.links?.wikipedia) ? country.links.wikipedia : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Explorer
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => toggleCompare(country.cca2)}
            aria-pressed={isCompared}
            className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
              isCompared
                ? "border-sky-600 bg-sky-600 text-white hover:bg-sky-700"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            {isCompared ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
            )}
            {isCompared ? "Added to Compare" : "Compare"}
          </button>

          <button
            type="button"
            onClick={() => toggleBookmark(country.cca2)}
            aria-pressed={isBookmarked}
            className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
              isBookmarked
                ? "border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            <Star className={`h-4 w-4 ${isBookmarked ? "fill-current" : ""}`} aria-hidden="true" />
            {isBookmarked ? "Saved" : "Save"}
          </button>
        </div>
      </div>

      <section className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="lg:col-span-5">
          <div className="aspect-[3/2] overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
            {flagSrc ? (
              <img
                src={flagSrc}
                alt={country.flag?.alt || `${country.name} flag`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No flag available
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                ISO: {country.cca2}
                {country.cca3 ? ` / ${country.cca3}` : ""}
              </span>
              <span
                className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                  country.landlocked
                    ? "bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300"
                    : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {country.landlocked ? "Landlocked (no sea access)" : "Coastal access"}
              </span>
            </div>
            <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
              {country.name}
            </h1>
            {country.officialName && country.officialName !== country.name && (
              <p className="mt-1 text-base font-medium text-slate-500 dark:text-slate-400">
                Official name: {country.officialName}
              </p>
            )}
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-700 sm:text-base dark:text-slate-300">
              {buildCountrySummary(country)}
            </p>
          </div>

          {country.altSpellings.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {country.altSpellings.slice(0, 4).map((alt, idx) => (
                <span
                  key={`${alt}-${idx}`}
                  className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {alt}
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-1">
            {mapUrl && (
              <a
                href={mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <MapPin className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                Open in Maps
                <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </a>
            )}
            {wikiUrl && (
              <a
                href={wikiUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Globe className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                Wikipedia
                <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </section>

      <section aria-label="Key telemetry" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <Users className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            Population
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {formatNumber(country.population)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Total residents</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <Ruler className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            Area
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {formatArea(country.areaKm2)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Total surface area</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <Globe className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            Population density
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {formatDensity(country.population, country.areaKm2)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">People per square km</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <Clock className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              Local time
            </span>
            {country.timezones.length > 1 && (
              <select
                aria-label="Select timezone"
                value={activeTimezone}
                onChange={(e) => setSelectedTimezone(e.target.value)}
                className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {country.timezones.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            )}
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {localTime || "N/A"}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {activeTimezone || "Timezone unavailable"}
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Geography & Civics
          </h2>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Capital</dt>
              <dd className="mt-1 text-base font-medium text-slate-900 dark:text-slate-100">
                {country.capital.length > 0 ? country.capital.join(", ") : "N/A"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Coordinates (Lat, Lng)
              </dt>
              <dd className="tabular-nums mt-1 text-base font-medium text-slate-900 dark:text-slate-100">
                {latLong}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Region</dt>
              <dd className="mt-1 text-base font-medium text-slate-900 dark:text-slate-100">
                {country.region}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Subregion</dt>
              <dd className="mt-1 text-base font-medium text-slate-900 dark:text-slate-100">
                {country.subregion}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Official languages
              </dt>
              <dd className="mt-1 text-base font-medium text-slate-900 dark:text-slate-100">
                {country.languages.length > 0 ? country.languages.join(", ") : "N/A"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Internet domain (TLD)
              </dt>
              <dd className="mt-1 text-base font-medium text-slate-900 dark:text-slate-100">
                {country.tlds.length > 0 ? country.tlds.join(", ") : "N/A"}
              </dd>
            </div>
          </dl>
        </div>

        <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Dialing & Currency
          </h2>

          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              International dialing prefix
            </div>
            <p className="tabular-nums mt-1 text-2xl font-bold text-sky-700 dark:text-sky-400">
              {primaryCallingCode}
            </p>
            {callingCodeCountries.length > 0 && (
              <div className="mt-1.5">
                <button
                  type="button"
                  aria-expanded={showCallingCountries}
                  onClick={() => setShowCallingCountries((prev) => !prev)}
                  className="cursor-pointer text-sm font-medium text-sky-700 underline underline-offset-4 hover:text-sky-800 dark:text-sky-400 dark:hover:text-sky-300"
                >
                  {callingCodeCountries.length}{" "}
                  {callingCodeCountries.length === 1 ? "country" : "countries"} with this calling code
                </button>
                {showCallingCountries && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                    {callingCodeCountries.map((item) => (
                      <Link
                        key={item.cca2}
                        to={`/country/${encodeURIComponent(item.name)}`}
                        className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-sky-400 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:text-sky-400"
                      >
                        {item.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Official currency
            </div>
            <p className="mt-1 text-xl font-bold text-sky-700 sm:text-2xl dark:text-sky-400">
              {currencySummary}
            </p>
            {currencyCountries.length > 0 && (
              <div className="mt-1.5">
                <button
                  type="button"
                  aria-expanded={showCurrencyCountries}
                  onClick={() => setShowCurrencyCountries((prev) => !prev)}
                  className="cursor-pointer text-sm font-medium text-sky-700 underline underline-offset-4 hover:text-sky-800 dark:text-sky-400 dark:hover:text-sky-300"
                >
                  {currencyCountries.length}{" "}
                  {currencyCountries.length === 1 ? "country" : "countries"} with this currency
                </button>
                {showCurrencyCountries && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                    {currencyCountries.map((item) => (
                      <Link
                        key={item.cca2}
                        to={`/country/${encodeURIComponent(item.name)}`}
                        className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-sky-400 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:text-sky-400"
                      >
                        {item.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Bordering Countries
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Select any neighboring country to inspect its profile.
          </p>
          {neighborCountries.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
              No land borders recorded (island or isolated territory).
            </p>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2.5">
              {neighborCountries.map((neighbor) => {
                const nFlag = isSafeHttpsUrl(neighbor.flag?.png) ? neighbor.flag.png : null;
                return (
                  <Link
                    key={neighbor.cca2}
                    to={`/country/${encodeURIComponent(neighbor.name)}`}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-800 transition-colors hover:border-sky-400 hover:bg-sky-50 hover:text-sky-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-600 dark:hover:bg-sky-950/50"
                  >
                    {nFlag && (
                      <img
                        src={nFlag}
                        alt=""
                        className="h-4 w-6 rounded-xs object-cover"
                        loading="lazy"
                      />
                    )}
                    {neighbor.name}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Distance Calculator
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Straight-line great-circle distance from {country.name} to another country center.
          </p>
          <div className="mt-4">
            <label htmlFor="distance-target" className="sr-only">
              Select destination country
            </label>
            <select
              id="distance-target"
              value={distanceTargetCode}
              onChange={(e) => setDistanceTargetCode(e.target.value)}
              className="min-h-[44px] w-full cursor-pointer rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">Choose a destination country...</option>
              {catalog
                .filter((item) => item.cca2 !== country.cca2 && item.latlng)
                .map((item) => (
                  <option key={item.cca2} value={item.cca2}>
                    {item.name}
                  </option>
                ))}
            </select>

            {distanceResult && (
              <div className="mt-4 rounded-xl bg-sky-50 p-4 dark:bg-sky-950/40">
                <p className="text-xs font-medium text-sky-700 dark:text-sky-300">
                  {country.name} to {distanceResult.targetName}
                </p>
                <p className="tabular-nums mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                  {formatNumber(distanceResult.km)} km
                  <span className="ml-2 text-base font-medium text-slate-500 dark:text-slate-400">
                    ({formatNumber(distanceResult.miles)} mi)
                  </span>
                </p>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export default CountryDetailPage;
