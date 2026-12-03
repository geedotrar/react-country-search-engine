import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler, { resetServerCatalogCache } from "./countries.js";

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    headers,
    body: "",
    setHeader(key, value) {
      headers[key] = value;
    },
    end(payload = "") {
      this.body = payload;
    },
  };
}

const sampleUpstreamCountry = {
  names: { common: "Indonesia", official: "Republic of Indonesia", alternates: ["ID", "RI"] },
  codes: { alpha_2: "ID", alpha_3: "IDN" },
  capitals: [{ name: "Jakarta" }],
  flag: {
    url_png: "https://flags.restcountries.com/v5/w640/id.png",
    url_svg: "https://flags.restcountries.com/v5/svg/id.svg",
    description: "Flag of Indonesia",
  },
  region: "Asia",
  subregion: "South-Eastern Asia",
  area: { kilometers: 1904569 },
  population: 290125073,
  landlocked: false,
  borders: ["TLS", "MYS", "PNG"],
  languages: [{ name: "Indonesian" }],
  timezones: ["UTC+07:00"],
  tlds: [".id"],
  coordinates: { lat: -5, lng: 120 },
  calling_codes: ["62"],
  currencies: [{ code: "IDR", name: "Indonesian rupiah", symbol: "Rp" }],
  links: { google_maps: "https://goo.gl/maps/example" },
};

describe("/api/countries serverless proxy", () => {
  const originalKey = process.env.RESTCOUNTRIES_API_KEY;

  beforeEach(() => {
    resetServerCatalogCache();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.RESTCOUNTRIES_API_KEY;
    } else {
      process.env.RESTCOUNTRIES_API_KEY = originalKey;
    }
  });

  it("rejects non-GET requests", async () => {
    const res = createMockRes();
    await handler({ method: "POST", url: "/api/countries", headers: {} }, res);
    expect(res.statusCode).toBe(405);
    expect(res.headers.Allow).toBe("GET");
  });

  it("returns 503 when RESTCOUNTRIES_API_KEY is missing", async () => {
    delete process.env.RESTCOUNTRIES_API_KEY;
    const res = createMockRes();
    await handler({ method: "GET", url: "/api/countries?action=catalog", headers: {} }, res);
    expect(res.statusCode).toBe(503);
    expect(JSON.parse(res.body).error).toMatch(/not configured/i);
  });

  it("rejects unknown action parameters", async () => {
    process.env.RESTCOUNTRIES_API_KEY = "test_secret_key";
    const res = createMockRes();
    await handler({ method: "GET", url: "/api/countries?action=evil", headers: {} }, res);
    expect(res.statusCode).toBe(400);
  });

  it("fetches v5 data with Bearer auth, sets ETag, and supports 304 Not Modified", async () => {
    process.env.RESTCOUNTRIES_API_KEY = "test_secret_key";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          meta: { total: 1 },
          objects: [sampleUpstreamCountry],
        },
      }),
    });

    const res1 = createMockRes();
    await handler({ method: "GET", url: "/api/countries?action=catalog", headers: {} }, res1);
    expect(res1.statusCode).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0][1].headers.Authorization).toBe("Bearer test_secret_key");
    expect(res1.headers["Cache-Control"]).toContain("s-maxage=604800");
    expect(res1.headers.ETag).toBeTruthy();

    const parsed1 = JSON.parse(res1.body);
    expect(parsed1.countries).toHaveLength(1);
    expect(parsed1.countries[0].population).toBe(290125073);
    expect(parsed1.countries[0].currencies[0].code).toBe("IDR");

    const res2 = createMockRes();
    await handler(
      {
        method: "GET",
        url: "/api/countries?action=catalog",
        headers: { "if-none-match": res1.headers.ETag },
      },
      res2
    );
    expect(res2.statusCode).toBe(304);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("serves stale cache when upstream fails after TTL", async () => {
    process.env.RESTCOUNTRIES_API_KEY = "test_secret_key";
    vi.useFakeTimers();
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: { meta: { total: 1 }, objects: [sampleUpstreamCountry] },
        }),
      })
      .mockRejectedValueOnce(new Error("Upstream outage"));

    const res1 = createMockRes();
    await handler({ method: "GET", url: "/api/countries?action=catalog", headers: {} }, res1);
    expect(res1.statusCode).toBe(200);

    vi.advanceTimersByTime(8 * 24 * 60 * 60 * 1000);

    const res2 = createMockRes();
    await handler({ method: "GET", url: "/api/countries?action=catalog", headers: {} }, res2);
    expect(res2.statusCode).toBe(200);
    expect(res2.headers["X-Cache"]).toBe("STALE");
    expect(JSON.parse(res2.body).countries).toHaveLength(1);
    vi.useRealTimers();
  });

  it("enforces per-IP rate limiting", async () => {
    process.env.RESTCOUNTRIES_API_KEY = "test_secret_key";
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ data: { meta: { total: 1 }, objects: [sampleUpstreamCountry] } }),
    });

    for (let i = 0; i < 60; i += 1) {
      const res = createMockRes();
      await handler(
        { method: "GET", url: "/api/countries?action=catalog", headers: { "x-forwarded-for": "1.2.3.4" } },
        res
      );
      expect(res.statusCode).toBe(200);
    }

    const blocked = createMockRes();
    await handler(
      { method: "GET", url: "/api/countries?action=catalog", headers: { "x-forwarded-for": "1.2.3.4" } },
      blocked
    );
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers["Retry-After"]).toBeTruthy();
  });
});
