import { useQuery } from "@tanstack/react-query";
import { fetchCountriesCatalog, readCachedCatalog } from "../api/countriesClient";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function useCountriesCatalog() {
  return useQuery({
    queryKey: ["countries", "catalog"],
    queryFn: ({ signal }) => fetchCountriesCatalog({ signal }),
    initialData: () => readCachedCatalog(),
    staleTime: ONE_DAY_MS,
    gcTime: ONE_DAY_MS,
    retry: (failureCount, error) => {
      const status = error?.response?.status ?? error?.status;
      if (status && status >= 400 && status < 500 && status !== 429) {
        return false;
      }
      return failureCount < 2;
    },
  });
}
