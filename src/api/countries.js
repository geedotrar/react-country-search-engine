import axios from "axios";

const apiClient = axios.create({
  baseURL: "/api",
  timeout: 12000,
  headers: {
    Accept: "application/json",
  },
});

const MAX_QUERY_LENGTH = 100;
const STORAGE_KEY = "country_catalog_v5";
const CLIENT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

let memoryCatalog = null;
let inFlightCatalogPromise = null;

export function isSafeHttpsUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function clearClientCatalogCache() {
  memoryCatalog = null;
  inFlightCatalogPromise = null;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
}

function readStorageCatalog() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      !Array.isArray(parsed.countries) ||
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt <= Date.now()
    ) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed.countries;
  } catch {
    return null;
  }
}

function writeStorageCatalog(countries) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        countries,
        expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
      })
    );
  } catch {
    return;
  }
}

export async function getCountryCatalog(signal) {
  if (memoryCatalog && memoryCatalog.expiresAt > Date.now()) {
    return memoryCatalog.countries;
  }

  const stored = readStorageCatalog();
  if (stored) {
    memoryCatalog = { countries: stored, expiresAt: Date.now() + CLIENT_CACHE_TTL_MS };
    return stored;
  }

  if (!inFlightCatalogPromise) {
    inFlightCatalogPromise = apiClient
      .get("/countries?action=catalog")
      .then((response) => {
        const countries = Array.isArray(response.data?.countries) ? response.data.countries : [];
        const isDemo = Boolean(response.data?.isDemo);

        if (!isDemo && countries.length > 0) {
          memoryCatalog = {
            countries,
            expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
          };
          writeStorageCatalog(countries);
        }

        return countries;
      })
      .finally(() => {
        inFlightCatalogPromise = null;
      });
  }

  if (!signal) {
    return inFlightCatalogPromise;
  }

  if (signal.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  return new Promise((resolve, reject) => {
    const onAbort = () => reject(new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });

    inFlightCatalogPromise.then(
      (countries) => {
        signal.removeEventListener("abort", onAbort);
        resolve(countries);
      },
      (err) => {
        signal.removeEventListener("abort", onAbort);
        reject(err);
      }
    );
  });
}

export async function searchCountriesByName(query, signal) {
  const trimmed = typeof query === "string" ? query.trim() : "";
  if (!trimmed || trimmed.length > MAX_QUERY_LENGTH) {
    return [];
  }

  const catalog = await getCountryCatalog(signal);
  const lower = trimmed.toLowerCase();

  const prefixMatches = [];
  const substringMatches = [];

  for (const country of catalog) {
    const nameLower = typeof country?.name === "string" ? country.name.toLowerCase() : "";
    if (!nameLower) continue;

    if (nameLower.startsWith(lower)) {
      prefixMatches.push(country);
    } else if (nameLower.includes(lower)) {
      substringMatches.push(country);
    }
  }

  return [...prefixMatches, ...substringMatches].slice(0, 5);
}

export async function getCountryDetailByName(countryName, signal) {
  const trimmed = typeof countryName === "string" ? countryName.trim() : "";
  if (!trimmed || trimmed.length > MAX_QUERY_LENGTH) {
    throw new Error("Invalid country name");
  }

  const catalog = await getCountryCatalog(signal);
  const lowerName = trimmed.toLowerCase();
  const country = catalog.find(
    (item) => typeof item?.name === "string" && item.name.toLowerCase() === lowerName
  );

  if (!country) {
    const err = new Error("Country not found");
    err.status = 404;
    throw err;
  }

  const primaryCallingCode = country.callingCodes?.[0] || "";
  const primaryCurrency = country.currencies?.[0] || "";

  const callingCodeCountries = primaryCallingCode
    ? catalog
        .filter((item) => Array.isArray(item.callingCodes) && item.callingCodes.includes(primaryCallingCode))
        .map((item) => item.name)
    : [];

  const currencyCountries = primaryCurrency
    ? catalog
        .filter((item) => Array.isArray(item.currencies) && item.currencies.includes(primaryCurrency))
        .map((item) => item.name)
    : [];

  return {
    country,
    callingCodeCountries,
    currencyCountries,
  };
}
