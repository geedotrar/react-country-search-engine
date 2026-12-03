const numberFormatter = new Intl.NumberFormat("en-US");
const compactFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatNumber(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "N/A";
  return numberFormatter.format(value);
}

export function formatCompactNumber(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "N/A";
  return compactFormatter.format(value);
}

export function formatArea(km2) {
  if (typeof km2 !== "number" || !Number.isFinite(km2)) return "N/A";
  return `${numberFormatter.format(Math.round(km2))} km²`;
}

export function computeDensity(population, areaKm2) {
  if (
    typeof population !== "number" ||
    typeof areaKm2 !== "number" ||
    !Number.isFinite(population) ||
    !Number.isFinite(areaKm2) ||
    areaKm2 <= 0
  ) {
    return null;
  }
  return population / areaKm2;
}

export function formatDensity(population, areaKm2) {
  const density = computeDensity(population, areaKm2);
  if (density === null) return "N/A";
  return `${numberFormatter.format(Math.round(density * 10) / 10)} /km²`;
}

export function haversineDistanceKm(coordsA, coordsB) {
  if (!Array.isArray(coordsA) || !Array.isArray(coordsB) || coordsA.length < 2 || coordsB.length < 2) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(coordsB[0] - coordsA[0]);
  const dLng = toRad(coordsB[1] - coordsA[1]);
  const lat1 = toRad(coordsA[0]);
  const lat2 = toRad(coordsB[0]);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

export function parseUtcOffsetMinutes(timezone) {
  if (typeof timezone !== "string") return null;
  const trimmed = timezone.trim();
  if (trimmed === "UTC") return 0;
  const match = trimmed.match(/^UTC([+-])(\d{2}):(\d{2})$/);
  if (!match) return null;
  const sign = match[1] === "-" ? -1 : 1;
  const hours = Number(match[2]);
  const minutes = Number(match[3]);
  return sign * (hours * 60 + minutes);
}

export function getCountryLocalTime(timezone, now = new Date()) {
  const offsetMinutes = parseUtcOffsetMinutes(timezone);
  if (offsetMinutes === null) return null;
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const localDate = new Date(utcMs + offsetMinutes * 60000);
  const hh = String(localDate.getHours()).padStart(2, "0");
  const mm = String(localDate.getMinutes()).padStart(2, "0");
  const ss = String(localDate.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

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
