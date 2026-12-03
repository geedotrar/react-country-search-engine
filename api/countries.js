import { createHash } from "node:crypto";

const UPSTREAM_BASE = "https://api.restcountries.com/countries/v5";
const PAGE_LIMIT = 100;
const MAX_PAGES = 5;
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const UPSTREAM_TIMEOUT_MS = 10000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const RATE_LIMIT_MAX_KEYS = 1000;

const RESPONSE_FIELDS = [
  "names.common",
  "names.official",
  "names.alternates",
  "codes.alpha_2",
  "codes.alpha_3",
  "capitals",
  "flag.url_png",
  "flag.url_svg",
  "flag.description",
  "region",
  "subregion",
  "area.kilometers",
  "borders",
  "calling_codes",
  "coordinates",
  "currencies",
  "landlocked",
  "languages",
  "links",
  "population",
  "timezones",
  "tlds",
].join(",");

let catalogCache = {
  data: null,
  etag: null,
  isDemo: false,
  expiresAt: 0,
};
let inFlightCatalogPromise = null;
const ipRateStore = new Map();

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

function getClientIp(req) {
  const forwarded = req.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function checkRateLimit(ip) {
  const now = Date.now();
  if (ipRateStore.size > RATE_LIMIT_MAX_KEYS) {
    ipRateStore.clear();
  }

  const record = ipRateStore.get(ip);
  if (!record || record.resetAt <= now) {
    ipRateStore.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfter: 0 };
  }

  if (record.count >= RATE_LIMIT_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((record.resetAt - now) / 1000)),
    };
  }

  record.count += 1;
  return { allowed: true, retryAfter: 0 };
}

function normalizeCountry(raw) {
  if (!raw || typeof raw !== "object") return null;

  const commonName = typeof raw.names?.common === "string" ? raw.names.common.trim() : "";
  const alpha2 = typeof raw.codes?.alpha_2 === "string" ? raw.codes.alpha_2.trim().toUpperCase() : "";
  if (!commonName || !alpha2) return null;

  const officialName =
    typeof raw.names?.official === "string" && raw.names.official.trim()
      ? raw.names.official.trim()
      : commonName;
  const alpha3 =
    typeof raw.codes?.alpha_3 === "string" ? raw.codes.alpha_3.trim().toUpperCase() : "";

  const capitals = Array.isArray(raw.capitals)
    ? raw.capitals.map((c) => (typeof c?.name === "string" ? c.name.trim() : "")).filter(Boolean)
    : [];

  const callingCodes = Array.isArray(raw.calling_codes)
    ? raw.calling_codes.map((code) => String(code).replace(/[^0-9]/g, "")).filter(Boolean)
    : [];

  const currencies = Array.isArray(raw.currencies)
    ? raw.currencies
        .map((c) => {
          const code = typeof c?.code === "string" ? c.code.trim().toUpperCase() : "";
          if (!code) return null;
          return {
            code,
            name: typeof c?.name === "string" ? c.name.trim() : code,
            symbol: typeof c?.symbol === "string" ? c.symbol.trim() : "",
          };
        })
        .filter(Boolean)
    : [];

  const languages = Array.isArray(raw.languages)
    ? raw.languages
        .map((lang) => (typeof lang?.name === "string" ? lang.name.trim() : ""))
        .filter(Boolean)
    : [];

  const borders = Array.isArray(raw.borders)
    ? raw.borders.map((b) => String(b).trim().toUpperCase()).filter(Boolean)
    : [];

  const timezones = Array.isArray(raw.timezones)
    ? raw.timezones.filter((tz) => typeof tz === "string" && tz.trim().length > 0)
    : [];

  const tlds = Array.isArray(raw.tlds)
    ? raw.tlds.filter((tld) => typeof tld === "string" && tld.trim().length > 0)
    : [];

  const altSpellings = Array.isArray(raw.names?.alternates)
    ? raw.names.alternates.filter((alt) => typeof alt === "string" && alt.trim().length > 0)
    : [];

  const lat = typeof raw.coordinates?.lat === "number" ? raw.coordinates.lat : null;
  const lng = typeof raw.coordinates?.lng === "number" ? raw.coordinates.lng : null;
  const areaKm2 =
    typeof raw.area?.kilometers === "number" && Number.isFinite(raw.area.kilometers)
      ? raw.area.kilometers
      : null;
  const population =
    typeof raw.population === "number" && Number.isFinite(raw.population) ? raw.population : 0;

  return {
    cca2: alpha2,
    cca3: alpha3,
    name: commonName,
    officialName,
    altSpellings,
    capital: capitals,
    region: typeof raw.region === "string" && raw.region ? raw.region : "Other",
    subregion: typeof raw.subregion === "string" && raw.subregion ? raw.subregion : "N/A",
    latlng: lat !== null && lng !== null ? [lat, lng] : null,
    areaKm2,
    population,
    landlocked: Boolean(raw.landlocked),
    borders,
    languages,
    timezones,
    tlds,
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
    links: {
      googleMaps: isSafeHttpsUrl(raw.links?.google_maps),
      openStreetMaps: isSafeHttpsUrl(raw.links?.open_street_maps),
      wikipedia: isSafeHttpsUrl(raw.links?.wikipedia),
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
  const total =
    typeof payload?.data?.meta?.total === "number" ? payload.data.meta.total : objects.length;
  const isDemo = Boolean(payload?.data?._demo);

  return { objects, total, isDemo };
}

function buildEtag(countries) {
  const hash = createHash("sha256").update(JSON.stringify(countries)).digest("hex").slice(0, 16);
  return `"${hash}"`;
}

async function loadCatalog(apiKey) {
  const now = Date.now();
  if (catalogCache.data && catalogCache.expiresAt > now) {
    return { ...catalogCache, stale: false };
  }

  if (inFlightCatalogPromise) {
    return inFlightCatalogPromise;
  }

  inFlightCatalogPromise = (async () => {
    try {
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
        etag: buildEtag(deduped),
        isDemo,
        expiresAt: Date.now() + CACHE_TTL_MS,
      };

      return { ...catalogCache, stale: false };
    } catch (err) {
      if (catalogCache.data) {
        return { ...catalogCache, stale: true };
      }
      throw err;
    }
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
  catalogCache = { data: null, etag: null, isDemo: false, expiresAt: 0 };
  inFlightCatalogPromise = null;
  ipRateStore.clear();
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Method not allowed" }, { Allow: "GET" });
  }

  const rate = checkRateLimit(getClientIp(req));
  if (!rate.allowed) {
    return sendJson(
      res,
      429,
      { error: "Too many requests. Please try again shortly." },
      { "Retry-After": String(rate.retryAfter) }
    );
  }

  const apiKey = process.env.RESTCOUNTRIES_API_KEY?.trim();
  if (!apiKey) {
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
    const { data: catalog, etag, isDemo, stale } = await loadCatalog(apiKey);

    const cacheHeader = isDemo
      ? "no-store"
      : "public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000";
    const xCache = stale ? "STALE" : "HIT";

    if (action === "catalog") {
      const ifNoneMatch = req.headers?.["if-none-match"];
      if (!isDemo && etag && ifNoneMatch === etag) {
        res.statusCode = 304;
        res.setHeader("ETag", etag);
        res.setHeader("Cache-Control", cacheHeader);
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.end();
        return;
      }

      return sendJson(
        res,
        200,
        { countries: catalog, isDemo },
        {
          "Cache-Control": cacheHeader,
          ...(etag && !isDemo ? { ETag: etag } : {}),
          "X-Cache": xCache,
        }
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
        .slice(0, 8)
        .map(({ cca2, name, region, flag }) => ({ cca2, name, region, flag }));

      return sendJson(
        res,
        200,
        { countries: matches, isDemo },
        { "Cache-Control": cacheHeader, "X-Cache": xCache }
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
    const primaryCurrency = country.currencies[0]?.code || "";

    const callingCodeCountries = primaryCallingCode
      ? catalog.filter((c) => c.callingCodes.includes(primaryCallingCode)).map((c) => c.name)
      : [];
    const currencyCountries = primaryCurrency
      ? catalog
          .filter((c) => c.currencies.some((cur) => cur.code === primaryCurrency))
          .map((c) => c.name)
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
      { "Cache-Control": cacheHeader, "X-Cache": xCache }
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
