import axios from "axios";

const apiClient = axios.create({
  baseURL: "https://restcountries.com",
  timeout: 10000,
  headers: {
    Accept: "application/json",
  },
});

const MAX_QUERY_LENGTH = 100;

/**
 * Validates that an external URL uses HTTPS before rendering it in the DOM.
 */
export function isSafeHttpsUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function searchCountriesByName(query, signal) {
  const trimmed = typeof query === "string" ? query.trim() : "";
  if (!trimmed || trimmed.length > MAX_QUERY_LENGTH) {
    return [];
  }

  const response = await apiClient.get(
    `/v3.1/name/${encodeURIComponent(trimmed)}?fields=name,cca2`,
    { signal }
  );

  if (!Array.isArray(response.data)) {
    return [];
  }

  return response.data.slice(0, 5);
}

export async function getCountryByName(countryName, signal) {
  const trimmed = typeof countryName === "string" ? countryName.trim() : "";
  if (!trimmed || trimmed.length > MAX_QUERY_LENGTH) {
    throw new Error("Invalid country name");
  }

  const response = await apiClient.get(
    `/v3.1/name/${encodeURIComponent(trimmed)}?fullText=true`,
    { signal }
  );

  if (!Array.isArray(response.data) || response.data.length === 0) {
    throw new Error("Country not found");
  }

  return response.data[0];
}

export async function getCountriesByCallingCode(callingCode, signal) {
  const sanitized = String(callingCode ?? "").replace(/[^0-9]/g, "");
  if (!sanitized) {
    return [];
  }

  const response = await apiClient.get(
    `/v2/callingcode/${encodeURIComponent(sanitized)}?fields=name`,
    { signal }
  );

  if (!Array.isArray(response.data)) {
    return [];
  }

  return response.data
    .map((item) => (typeof item?.name === "string" ? item.name : null))
    .filter(Boolean);
}

export async function getCountriesByCurrency(currencyCode, signal) {
  const sanitized = String(currencyCode ?? "").replace(/[^a-zA-Z]/g, "");
  if (!sanitized) {
    return [];
  }

  const response = await apiClient.get(
    `/v3.1/currency/${encodeURIComponent(sanitized)}?fields=name,cca2`,
    { signal }
  );

  if (!Array.isArray(response.data)) {
    return [];
  }

  return response.data
    .map((item) => item?.name?.common)
    .filter((name) => typeof name === "string" && name.length > 0);
}
