import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppPreferencesProvider } from "./shared/context/AppPreferencesContext";
import ErrorBoundary from "./shared/components/ErrorBoundary";
import AppShell from "./shared/components/AppShell";
import ExplorerPage from "./features/countries/pages/ExplorerPage";

const CountryDetailPage = lazy(() => import("./features/countries/pages/CountryDetailPage"));
const ComparePage = lazy(() => import("./features/compare/pages/ComparePage"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  },
});

function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-label="Loading view">
      <div className="h-9 w-9 animate-spin rounded-full border-3 border-sky-600 border-t-transparent" />
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppPreferencesProvider>
        <BrowserRouter>
          <ErrorBoundary>
            <AppShell>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  <Route path="/" element={<ExplorerPage />} />
                  <Route path="/country/:countryName" element={<CountryDetailPage />} />
                  <Route path="/compare" element={<ComparePage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </AppShell>
          </ErrorBoundary>
        </BrowserRouter>
      </AppPreferencesProvider>
    </QueryClientProvider>
  );
}

export default App;
