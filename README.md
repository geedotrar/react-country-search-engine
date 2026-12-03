# GeoScopes

GeoScopes is a React web app for searching, filtering, and comparing world countries. It reads country data from REST Countries v5 through a server-side proxy to protect the API key and keep upstream requests low.

## Features

- **Country Explorer (`/`)**: Debounced search (`180ms`) by name, official name, capital, language, ISO code (`cca2`/`cca3`), or currency. Supports region, landlocked, and saved filters, sorting by name, population, area, or density, URL-synced query parameters (`?q=&region=&sort=&landlocked=&saved=`), live summary stats, and batched card rendering (`24` per batch).
- **Quick Search (`Ctrl+K` / `Cmd+K`)**: Keyboard-accessible modal (`ArrowUp`, `ArrowDown`, `Enter`, `Escape`) with recent search history.
- **Country Detail (`/country/:countryName`)**: Auto-generated overview summary, population, area, density, live local clock (`1s` tick) with timezone switcher, geography/civic metadata, expandable lists of countries sharing the same calling code or currency, clickable bordering countries, and a great-circle distance calculator (`km` and `mi`).
- **Compare Mode (`/compare`)**: Side-by-side comparison for up to 3 countries with proportional bars and leader badges (`Highest` / `Largest`), plus a floating selection bar across pages.
- **Watchlist & Theme**: Saved countries and light/dark theme stored in `localStorage` under `geoscopes_*` keys.

## Architecture & Caching

Because there are around 250 countries and the REST Countries v5 free plan caps page size at `limit=100`, the proxy fetches the full compact catalog in up to 3 requests instead of making upstream calls on every keystroke:

1. **Browser**: TanStack Query stores the catalog in memory and `localStorage` (`24h` TTL), validated by Zod (`CatalogResponseSchema`). Search, filters, neighbors, and comparisons run locally from this cached data.
2. **Proxy (`/api/countries`)**: Caches the normalized catalog in server memory (`7d` TTL), deduplicates concurrent cold-start requests, supports `ETag` (`304 Not Modified`), falls back to stale cache (`X-Cache: STALE`) on upstream errors, and applies per-IP rate limiting (`60` requests per minute).
3. **CDN**: Sets `Cache-Control: public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000`.

## Project Structure

### Backend (`api/`)

- `api/countries.js`: Vercel serverless handler and REST Countries v5 client (`handler`, `loadCatalog`, `normalizeCountry`, `checkRateLimit`, `resetServerCatalogCache`).
- `api/countries.test.js`: Unit tests for method validation (`405`), missing key (`503`), bad params (`400`), `ETag`/`304`, stale cache fallback, and rate limiting (`429`).

### Frontend (`src/`)

- `src/App.jsx`: App shell, `QueryClientProvider`, `AppPreferencesProvider`, `ErrorBoundary`, and lazy-loaded routes (`/country/:countryName`, `/compare`).
- `src/index.jsx`: App entry point and `reportWebVitals`.
- `src/index.css`: Tailwind v4 setup, light/dark CSS tokens, `tabular-nums`, and base pointer cursor rules.
- `src/features/countries/api/catalogSchema.js`: Zod schemas (`CountrySchema`, `CatalogResponseSchema`, `CurrencySchema`).
- `src/features/countries/api/countriesClient.js`: HTTP client and `localStorage` cache (`fetchCountriesCatalog`, `readCachedCatalog`, `clearClientCatalogCache`, `getApiErrorMessage`).
- `src/features/countries/hooks/useCountriesCatalog.js`: `useCountriesCatalog` TanStack Query hook.
- `src/features/countries/pages/ExplorerPage.jsx`: Main explorer page.
- `src/features/countries/pages/CountryDetailPage.jsx`: Country profile page (`buildCountrySummary`, live clock, borders, distance calculator).
- `src/features/countries/components/CountryCard.jsx`: Country grid card.
- `src/features/countries/components/CommandPaletteModal.jsx`: Quick search modal.
- `src/features/compare/pages/ComparePage.jsx`: 3-country comparison page.
- `src/shared/components/AppShell.jsx`: Header, navigation, floating compare bar, and footer.
- `src/shared/components/ErrorBoundary.jsx`: Fallback UI for route errors.
- `src/shared/context/AppPreferencesContext.jsx` & `useAppPreferences.js`: Context and hook for theme, bookmarks, compare list, and recent searches.
- `src/shared/hooks/useDebouncedValue.js` & `useLocalStorageState.js`: Reusable hooks.
- `src/shared/lib/formatters.js`: Formatting, Haversine distance, timezone clock, and `isSafeHttpsUrl`.

## Proxy API (`/api/countries`)

Only `GET` requests are accepted:

- `?action=catalog` (default): Returns `{ countries, isDemo }` (`200`), or `304` when `If-None-Match` matches `ETag`.
- `?action=search&q=<term>`: Returns up to 8 matching countries (`200`).
- `?action=detail&name=<country>`: Returns `{ country, callingCodeCountries, currencyCountries, isDemo }` (`200`), or `404` if not found.

Error codes: `400` (invalid parameter), `405` (method not allowed), `429` (rate limit exceeded with `Retry-After`), `502` (upstream error), `503` (missing `RESTCOUNTRIES_API_KEY`).

## Security

- `RESTCOUNTRIES_API_KEY` has no `VITE_` prefix and is read only on the server (`api/countries.js` and Vite dev middleware). The browser never connects to `api.restcountries.com`.
- `.gitignore` excludes `.env` and `.env.*` (except `.env.example`). `vite.config.js` blocks HTTP access to `.env`, `.env.*`, `.git`, and `api/**` via `server.fs.deny`.
- Payloads are validated with Zod, and external flag/map/Wikipedia URLs are filtered through `isSafeHttpsUrl()` to allow `https:` only.
- `vercel.json` and `vite.config.js` set `Content-Security-Policy` (`connect-src 'self'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy: strict-origin-when-cross-origin`.

## Tech Stack

- Frontend: React 19, React Router 8, TanStack Query 5, Zod 4, Tailwind CSS 4, Lucide Icons, Axios
- Backend: Node.js serverless function (`api/countries.js`)
- Tooling: Vite 8, Vitest 5, React Testing Library, ESLint 10

## Setup & Scripts

1. Install packages:
   ```bash
   npm install
   ```
2. Add your API key from [restcountries.com](https://restcountries.com/sign-up) to `.env`:
   ```env
   RESTCOUNTRIES_API_KEY=your_api_key_here
   ```
3. Run locally at `http://localhost:3000`:
   ```bash
   npm run dev
   ```

Available scripts:
- `npm run dev`: Start dev server with local `/api/countries` proxy
- `npm run build`: Build production bundle to `dist/`
- `npm run preview`: Preview production build locally
- `npm test`: Run tests with Vitest (`vitest run`)
- `npm run test:watch`: Run Vitest in watch mode
- `npm run lint`: Run ESLint

## Deployment (Vercel)

1. Push the repository to GitHub (`.env` is ignored by Git).
2. Import the project in Vercel and set `RESTCOUNTRIES_API_KEY` under Project Settings > Environment Variables.
3. Deploy. `vercel.json` handles `/api/*` routing, SPA rewrites, and security headers.
