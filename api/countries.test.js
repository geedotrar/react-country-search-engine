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
    end(payload) {
      this.body = payload;
    },
  };
}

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
    await handler({ method: "POST", url: "/api/countries" }, res);
    expect(res.statusCode).toBe(405);
    expect(res.headers.Allow).toBe("GET");
  });

  it("returns 503 when RESTCOUNTRIES_API_KEY is missing", async () => {
    delete process.env.RESTCOUNTRIES_API_KEY;
    const res = createMockRes();
    await handler({ method: "GET", url: "/api/countries?action=catalog" }, res);
    expect(res.statusCode).toBe(503);
    expect(JSON.parse(res.body).error).toMatch(/not configured/i);
  });

  it("rejects unknown action parameters", async () => {
    process.env.RESTCOUNTRIES_API_KEY = "test_secret_key";
    const res = createMockRes();
    await handler({ method: "GET", url: "/api/countries?action=evil" }, res);
    expect(res.statusCode).toBe(400);
  });

  it("fetches v5 data with Bearer auth and caches catalog across requests", async () => {
    process.env.RESTCOUNTRIES_API_KEY = "test_secret_key";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          meta: { total: 1 },
          objects: [
            {
              names: { common: "Indonesia", alternates: ["ID", "RI"] },
              codes: { alpha_2: "ID" },
              capitals: [{ name: "Jakarta" }],
              flag: {
                url_png: "https://flags.restcountries.com/v5/w640/id.png",
                url_svg: "https://flags.restcountries.com/v5/svg/id.svg",
                description: "Flag of Indonesia",
              },
              region: "Asia",
              subregion: "South-Eastern Asia",
              coordinates: { lat: -5, lng: 120 },
              calling_codes: ["62"],
              currencies: [{ code: "IDR" }],
            },
          ],
        },
      }),
    });

    const res1 = createMockRes();
    await handler({ method: "GET", url: "/api/countries?action=catalog" }, res1);
    expect(res1.statusCode).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0][1].headers.Authorization).toBe("Bearer test_secret_key");
    expect(res1.headers["Cache-Control"]).toContain("s-maxage=604800");

    const parsed1 = JSON.parse(res1.body);
    expect(parsed1.countries).toHaveLength(1);
    expect(parsed1.countries[0].name).toBe("Indonesia");

    const res2 = createMockRes();
    await handler({ method: "GET", url: "/api/countries?action=detail&name=Indonesia" }, res2);
    expect(res2.statusCode).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(JSON.parse(res2.body).country.capital).toEqual(["Jakarta"]);
  });
});
