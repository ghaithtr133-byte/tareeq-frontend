import countries from "flag-icons/country.json";

const isoCodes = new Set(countries.filter((country) => country.iso).map((country) => country.code.toUpperCase()));

/** Validate an ISO 3166-1 alpha-2 code before selecting a bundled SVG flag. */
export function countryFlagCode(countryCode: string | null | undefined): string | null {
  const code = countryCode?.trim().toUpperCase();
  if (!code || !isoCodes.has(code)) return null;
  return code;
}
