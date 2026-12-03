import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App.jsx";
import Country from "./pages/Country.jsx";
import * as countriesApi from "./api/countries.js";

vi.mock("./api/countries.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    searchCountriesByName: vi.fn(),
    getCountryDetailByName: vi.fn(),
  };
});

describe("Country Search Engine", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    countriesApi.clearClientCatalogCache();
  });

  it("renders the homepage search heading and input", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: /country/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/type any country name/i)).toBeInTheDocument();
  });

  it("debounces and displays country search results", async () => {
    const user = userEvent.setup();
    countriesApi.searchCountriesByName.mockResolvedValue([{ cca2: "ID", name: "Indonesia" }]);

    render(<App />);
    const input = screen.getByLabelText(/search country name/i);
    await user.type(input, "Indo");

    expect(await screen.findByRole("button", { name: "Indonesia" })).toBeInTheDocument();
  });

  it("renders country details safely and ignores unsafe flag URLs", async () => {
    countriesApi.getCountryDetailByName.mockResolvedValueOnce({
      country: {
        cca2: "ID",
        name: "Indonesia",
        altSpellings: ["ID", "Republic of Indonesia"],
        flag: {
          png: "javascript:alert(1)",
          svg: "https://flags.restcountries.com/v5/svg/id.svg",
          alt: "Flag of Indonesia",
        },
        callingCodes: ["62"],
        currencies: ["IDR"],
        latlng: [-5.0, 120.0],
        capital: ["Jakarta"],
        region: "Asia",
        subregion: "South-Eastern Asia",
      },
      callingCodeCountries: ["Indonesia"],
      currencyCountries: ["Indonesia"],
    });

    render(
      <MemoryRouter initialEntries={["/country/Indonesia"]}>
        <Routes>
          <Route path="/country/:countryName" element={<Country />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: "Indonesia" })).toBeInTheDocument();
    expect(screen.getByText("Jakarta")).toBeInTheDocument();
    expect(screen.getByText("IDR")).toBeInTheDocument();
    expect(screen.getByText("62")).toBeInTheDocument();

    const flagImg = screen.getByAltText("Flag of Indonesia");
    expect(flagImg).toHaveAttribute("src", "https://flags.restcountries.com/v5/svg/id.svg");
  });

  it("shows an error fallback when a country cannot be loaded", async () => {
    countriesApi.getCountryDetailByName.mockRejectedValueOnce(new Error("Not found"));

    render(
      <MemoryRouter initialEntries={["/country/UnknownCountry"]}>
        <Routes>
          <Route path="/country/:countryName" element={<Country />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/country data not found/i);
    });
  });

  it("validates HTTPS URLs strictly", () => {
    expect(countriesApi.isSafeHttpsUrl("https://flags.restcountries.com/v5/w640/id.png")).toBe(true);
    expect(countriesApi.isSafeHttpsUrl("http://flags.restcountries.com/v5/w640/id.png")).toBe(false);
    expect(countriesApi.isSafeHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(countriesApi.isSafeHttpsUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(countriesApi.isSafeHttpsUrl("")).toBe(false);
  });
});
