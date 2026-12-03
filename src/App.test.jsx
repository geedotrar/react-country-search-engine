import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App.jsx";
import * as countriesClient from "./features/countries/api/countriesClient.js";
import CountryDetailPage from "./features/countries/pages/CountryDetailPage.jsx";
import ComparePage from "./features/compare/pages/ComparePage.jsx";
import { AppPreferencesProvider } from "./shared/context/AppPreferencesContext.jsx";
import {
  computeDensity,
  getCountryLocalTime,
  haversineDistanceKm,
  isSafeHttpsUrl,
} from "./shared/lib/formatters.js";

vi.mock("./features/countries/api/countriesClient.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    fetchCountriesCatalog: vi.fn(),
    readCachedCatalog: vi.fn(() => undefined),
  };
});

const SAMPLE_COUNTRIES = [
  {
    cca2: "ID",
    cca3: "IDN",
    name: "Indonesia",
    officialName: "Republic of Indonesia",
    altSpellings: ["ID", "RI"],
    capital: ["Jakarta"],
    region: "Asia",
    subregion: "South-Eastern Asia",
    latlng: [-5, 120],
    areaKm2: 1904569,
    population: 277534122,
    landlocked: false,
    borders: ["MYS"],
    languages: ["Indonesian"],
    timezones: ["UTC+07:00", "UTC+08:00"],
    tlds: [".id"],
    callingCodes: ["62"],
    currencies: [{ code: "IDR", name: "Indonesian rupiah", symbol: "Rp" }],
    flag: {
      png: "https://flags.restcountries.com/v5/w640/id.png",
      svg: "https://flags.restcountries.com/v5/svg/id.svg",
      alt: "Flag of Indonesia",
    },
    links: {
      googleMaps: "https://goo.gl/maps/example",
      openStreetMaps: null,
      wikipedia: "https://en.wikipedia.org/wiki/Indonesia",
    },
  },
  {
    cca2: "MY",
    cca3: "MYS",
    name: "Malaysia",
    officialName: "Malaysia",
    altSpellings: ["MY"],
    capital: ["Kuala Lumpur"],
    region: "Asia",
    subregion: "South-Eastern Asia",
    latlng: [2.5, 112.5],
    areaKm2: 330803,
    population: 34308525,
    landlocked: false,
    borders: ["IDN"],
    languages: ["Malay"],
    timezones: ["UTC+08:00"],
    tlds: [".my"],
    callingCodes: ["60"],
    currencies: [{ code: "MYR", name: "Malaysian ringgit", symbol: "RM" }],
    flag: {
      png: "https://flags.restcountries.com/v5/w640/my.png",
      svg: "https://flags.restcountries.com/v5/svg/my.svg",
      alt: "Flag of Malaysia",
    },
    links: { googleMaps: null, openStreetMaps: null, wikipedia: null },
  },
  {
    cca2: "CH",
    cca3: "CHE",
    name: "Switzerland",
    officialName: "Swiss Confederation",
    altSpellings: ["CH"],
    capital: ["Bern"],
    region: "Europe",
    subregion: "Western Europe",
    latlng: [47, 8],
    areaKm2: 41284,
    population: 8850000,
    landlocked: true,
    borders: [],
    languages: ["German", "French", "Italian"],
    timezones: ["UTC+01:00"],
    tlds: [".ch"],
    callingCodes: ["41"],
    currencies: [{ code: "CHF", name: "Swiss franc", symbol: "Fr." }],
    flag: {
      png: "javascript:alert(1)",
      svg: "https://flags.restcountries.com/v5/svg/ch.svg",
      alt: "Flag of Switzerland",
    },
    links: { googleMaps: null, openStreetMaps: null, wikipedia: null },
  },
];

function renderWithProviders(ui, initialEntries = ["/"]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <AppPreferencesProvider>
        <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
      </AppPreferencesProvider>
    </QueryClientProvider>
  );
}

describe("GeoScopes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    countriesClient.fetchCountriesCatalog.mockResolvedValue(SAMPLE_COUNTRIES);
  });

  it("renders explorer, filters by search and region, and toggles bookmark", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Indonesia" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Switzerland" })).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/search country name/i);
    await user.type(searchInput, "Swiss");

    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Indonesia" })).not.toBeInTheDocument();
    });
    expect(screen.getByRole("heading", { name: "Switzerland" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /clear search query/i }));
    await user.click(screen.getByRole("button", { name: "Europe" }));

    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Indonesia" })).not.toBeInTheDocument();
    });
    expect(screen.getByRole("heading", { name: "Switzerland" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save Switzerland" }));
    expect(screen.getByRole("button", { name: "Remove Switzerland from saved" })).toBeInTheDocument();
  });

  it("renders country detail safely, resolves borders, and computes distance", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Routes>
        <Route path="/country/:countryName" element={<CountryDetailPage />} />
      </Routes>,
      ["/country/Switzerland"]
    );

    expect(await screen.findByRole("heading", { name: "Switzerland" })).toBeInTheDocument();
    expect(screen.getByText(/Switzerland is a landlocked country in Western Europe/i)).toBeInTheDocument();
    const flagImg = screen.getByAltText("Flag of Switzerland");
    expect(flagImg).toHaveAttribute("src", "https://flags.restcountries.com/v5/svg/ch.svg");

    const select = screen.getByLabelText(/select destination country/i);
    await user.selectOptions(select, "ID");
    expect(await screen.findByText(/switzerland to indonesia/i)).toBeInTheDocument();
  });

  it("renders compare page with selected countries", async () => {
    const user = userEvent.setup();
    localStorage.setItem("geoscopes_compare", JSON.stringify(["ID", "MY"]));

    renderWithProviders(
      <Routes>
        <Route path="/compare" element={<ComparePage />} />
      </Routes>,
      ["/compare"]
    );

    expect(await screen.findByRole("heading", { name: "Indonesia" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Malaysia" })).toBeInTheDocument();
    expect(screen.getAllByText("Highest").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Largest")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /remove indonesia from comparison/i }));
    expect(screen.queryByRole("heading", { name: "Indonesia" })).not.toBeInTheDocument();
  });

  it("formats metrics and validates HTTPS URLs accurately", () => {
    expect(isSafeHttpsUrl("https://flags.restcountries.com/v5/w640/id.png")).toBe(true);
    expect(isSafeHttpsUrl("http://flags.restcountries.com/v5/w640/id.png")).toBe(false);
    expect(isSafeHttpsUrl("javascript:alert(1)")).toBe(false);

    expect(computeDensity(1000, 10)).toBe(100);
    expect(computeDensity(1000, 0)).toBeNull();

    const dist = haversineDistanceKm([-5, 120], [2.5, 112.5]);
    expect(dist).toBeGreaterThan(1100);
    expect(dist).toBeLessThan(1250);

    const time = getCountryLocalTime("UTC+07:00", new Date("2026-01-01T00:00:00Z"));
    expect(time).toBe("07:00:00");
  });
});
