import axios from "axios";
import { CatalogResponseSchema } from "./catalogSchema";

const apiClient = axios.create({
  baseURL: "/api",
  timeout: 12000,
  headers: {
    Accept: "application/json",
  },
});

const STORAGE_KEY = "geoscopes_catalog_v5_1";
const CLIENT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export function clearClientCatalogCache() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
}

export function readCachedCatalog() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt <= Date.now() ||
      !Array.isArray(parsed.countries)
    ) {
      localStorage.removeItem(STORAGE_KEY);
      return undefined;
    }
    const validated = CatalogResponseSchema.safeParse({
      countries: parsed.countries,
      isDemo: false,
    });
    return validated.success ? validated.data.countries : undefined;
  } catch {
    return undefined;
  }
}

function writeCachedCatalog(countries) {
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

export async function fetchCountriesCatalog({ signal } = {}) {
  const cached = readCachedCatalog();
  if (cached) {
    return cached;
  }

  const response = await apiClient.get("/countries?action=catalog", { signal });
  const parsed = CatalogResponseSchema.parse(response.data);

  if (!parsed.isDemo && parsed.countries.length > 0) {
    writeCachedCatalog(parsed.countries);
  }

  return parsed.countries;
}

export function getApiErrorMessage(err) {
  const status = err?.response?.status ?? err?.status;
  if (status === 503) {
    return "Server API key is not configured. Check your server environment variable.";
  }
  if (status === 429) {
    return "Rate limit reached. Please wait a moment and try again.";
  }
  return "Unable to load country data right now.";
}
