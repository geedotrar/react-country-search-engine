const UPSTREAM_BASE = "https://api.restcountries.com/countries/v5";
const PAGE_LIMIT = 100;
const MAX_PAGES = 5;
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const UPSTREAM_TIMEOUT_MS = 10000;

const RESPONSE_FIELDS = [
  "names.common",
  "names.alternates",
  "codes.alpha_2",
  "capitals",
  "flag.url_png",
  "flag.url_svg",
  "flag.description",
  "region",
  "subregion",
  "coordinates",
  "calling_codes",
  "currencies",
].join(",");

let catalogCache = {
  data: null,
  isDemo: false,
  expiresAt: 0,
};
let inFlightCatalogPromise = null;

function isSafeHttpsUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function normalizeCountry(raw) {
  if (!raw || typeof raw !== "object") return null;

  const commonName = typeof raw.names?.common === "string" ? raw.names.common.trim() : "";
  const alpha2 = typeof raw.codes?.alpha_2 === "string" ? raw.codes.alpha_2.trim() : "";
  if (!commonName || !alpha2) return null;

  const capitals = Array.isArray(raw.capitals)
    ? raw.capitals.map((c) => (typeof c?.name === "string" ? c.name.trim() : "")).filter(Boolean)
    : [];

  const callingCodes = Array.isArray(raw.calling_codes)
    ? raw.calling_codes.map((code) => String(code).replace(/[^0-9]/g, "")).filter(Boolean)
    : [];

  const currencies = Array.isArray(raw.currencies)
    ? raw.currencies
        .map((c) => (typeof c?.code === "string" ? c.code.trim().toUpperCase() : ""))
        .filter(Boolean)
    : [];

  const altSpellings = Array.isArray(raw.names?.alternates)
    ? raw.names.alternates.filter((alt) => typeof alt === "string" && alt.trim().length > 0)
    : [];

  const lat = typeof raw.coordinates?.lat === "number" ? raw.coordinates.lat : null;
  const lng = typeof raw.coordinates?.lng === "number" ? raw.coordinates.lng : null;

  return {
    cca2: alpha2,
    name: commonName,
    altSpellings,
    capital: capitals,
    region: typeof raw.region === "string" && raw.region ? raw.region : "N/A",
    subregion: typeof raw.subregion === "string" && raw.subregion ? raw.subregion : "N/A",
    latlng: lat !== null && lng !== null ? [lat, lng] : null,
    callingCodes,
    currencies,
    flag: {
      png: isSafeHttpsUrl(raw.flag?.url_png),
      svg: isSafeHttpsUrl(raw.flag?.url_svg),
      alt:
        typeof raw.flag?.description === "string" && raw.flag.description.trim()
          ? raw.flag.description.trim()
          : `Flag of ${commonName}`,
    },
  };
}

async function fetchV5Page(apiKey, offset) {
  const url = `${UPSTREAM_BASE}?limit=${PAGE_LIMIT}&offset=${offset}&response_fields=${encodeURIComponent(
    RESPONSE_FIELDS
  )}`;

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  if (!response.ok) {
    const err = new Error("Upstream API error");
    err.status = response.status;
    throw err;
  }

  const payload = await response.json();
  const objects = Array.isArray(payload?.data?.objects) ? payload.data.objects : [];
  const total = typeof payload?.data?.meta?.total === "number" ? payload.data.meta.total : objects.length;
  const isDemo = Boolean(payload?.data?._demo);

  return { objects, total, isDemo };
}

async function loadCatalog(apiKey) {
  const now = Date.now();
  if (catalogCache.data && catalogCache.expiresAt > now) {
    return catalogCache;
  }

  if (inFlightCatalogPromise) {
    return inFlightCatalogPromise;
  }

  inFlightCatalogPromise = (async () => {
    const allCountries = [];
    let isDemo = false;

    for (let page = 0; page < MAX_PAGES; page += 1) {
      const offset = page * PAGE_LIMIT;
      const { objects, total, isDemo: pageIsDemo } = await fetchV5Page(apiKey, offset);
      if (pageIsDemo) {
        isDemo = true;
      }

      for (const item of objects) {
        const normalized = normalizeCountry(item);
        if (normalized) {
          allCountries.push(normalized);
        }
      }

      if (pageIsDemo || objects.length < PAGE_LIMIT || allCountries.length >= total) {
        break;
      }
    }

    const deduped = Array.from(
      new Map(allCountries.map((country) => [country.cca2, country])).values()
    ).sort((a, b) => a.name.localeCompare(b.name));

    catalogCache = {
      data: deduped,
      isDemo,
      expiresAt: Date.now() + CACHE_TTL_MS,
    };

    return catalogCache;
  })().finally(() => {
    inFlightCatalogPromise = null;
  });

  return inFlightCatalogPromise;
}

function sendJson(res, statusCode, body, extraHeaders = {}) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  for (const [key, value] of Object.entries(extraHeaders)) {
    res.setHeader(key, value);
  }
  res.end(JSON.stringify(body));
}

export function resetServerCatalogCache() {
  catalogCache = { data: null, isDemo: false, expiresAt: 0 };
  inFlightCatalogPromise = null;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Method not allowed" }, { Allow: "GET" });
  }

  const apiKey = process.env.RESTCOUNTRIES_API_KEY?.trim();
  if (!apiKey || apiKey === "your_restcountries_v5_api_key_here") {
    return sendJson(res, 503, {
      error: "Server API key is not configured.",
    });
  }

  const requestUrl = new URL(req.url || "/api/countries", "http://localhost");
  const action = requestUrl.searchParams.get("action") || "catalog";
  const allowedActions = new Set(["catalog", "search", "detail"]);

  if (!allowedActions.has(action)) {
    return sendJson(res, 400, { error: "Invalid action parameter." });
  }

  try {
    const { data: catalog, isDemo } = await loadCatalog(apiKey);

    const cacheHeader = isDemo
      ? "no-store"
      : "public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000";

    if (action === "catalog") {
      return sendJson(
        res,
        200,
        { countries: catalog, isDemo },
        { "Cache-Control": cacheHeader }
      );
    }

    if (action === "search") {
      const q = (requestUrl.searchParams.get("q") || "").trim();
      if (!q || q.length > 100) {
        return sendJson(res, 400, { error: "Invalid search query." });
      }
      const lower = q.toLowerCase();
      const matches = catalog
        .filter((c) => c.name.toLowerCase().includes(lower))
        .slice(0, 5)
        .map(({ cca2, name }) => ({ cca2, name }));

      return sendJson(
        res,
        200,
        { countries: matches, isDemo },
        { "Cache-Control": cacheHeader }
      );
    }

    const name = (requestUrl.searchParams.get("name") || "").trim();
    if (!name || name.length > 100) {
      return sendJson(res, 400, { error: "Invalid country name." });
    }

    const lowerName = name.toLowerCase();
    const country = catalog.find((c) => c.name.toLowerCase() === lowerName);
    if (!country) {
      return sendJson(res, 404, { error: "Country not found." });
    }

    const primaryCallingCode = country.callingCodes[0] || "";
    const primaryCurrency = country.currencies[0] || "";

    const callingCodeCountries = primaryCallingCode
      ? catalog.filter((c) => c.callingCodes.includes(primaryCallingCode)).map((c) => c.name)
      : [];
    const currencyCountries = primaryCurrency
      ? catalog.filter((c) => c.currencies.includes(primaryCurrency)).map((c) => c.name)
      : [];

    return sendJson(
      res,
      200,
      {
        country,
        callingCodeCountries,
        currencyCountries,
        isDemo,
      },
      { "Cache-Control": cacheHeader }
    );
  } catch (err) {
    if (err?.status === 429) {
      return sendJson(res, 429, {
        error: "Rate limit reached. Please try again shortly.",
      });
    }
    if (err?.status === 401 || err?.status === 403) {
      return sendJson(res, 502, {
        error: "Upstream authentication failed.",
      });
    }
    return sendJson(res, 502, {
      error: "Failed to fetch country data.",
    });
  }
}
