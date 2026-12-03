import { z } from "zod";

export const CurrencySchema = z.object({
  code: z.string(),
  name: z.string(),
  symbol: z.string(),
});

export const CountrySchema = z.object({
  cca2: z.string(),
  cca3: z.string().default(""),
  name: z.string(),
  officialName: z.string().default(""),
  altSpellings: z.array(z.string()).default([]),
  capital: z.array(z.string()).default([]),
  region: z.string().default("Other"),
  subregion: z.string().default("N/A"),
  latlng: z.tuple([z.number(), z.number()]).nullable().default(null),
  areaKm2: z.number().nullable().default(null),
  population: z.number().default(0),
  landlocked: z.boolean().default(false),
  borders: z.array(z.string()).default([]),
  languages: z.array(z.string()).default([]),
  timezones: z.array(z.string()).default([]),
  tlds: z.array(z.string()).default([]),
  callingCodes: z.array(z.string()).default([]),
  currencies: z.array(CurrencySchema).default([]),
  flag: z
    .object({
      png: z.string().nullable().default(null),
      svg: z.string().nullable().default(null),
      alt: z.string().default(""),
    })
    .default({ png: null, svg: null, alt: "" }),
  links: z
    .object({
      googleMaps: z.string().nullable().default(null),
      openStreetMaps: z.string().nullable().default(null),
      wikipedia: z.string().nullable().default(null),
    })
    .default({ googleMaps: null, openStreetMaps: null, wikipedia: null }),
});

export const CatalogResponseSchema = z.object({
  countries: z.array(CountrySchema),
  isDemo: z.boolean().optional().default(false),
});
