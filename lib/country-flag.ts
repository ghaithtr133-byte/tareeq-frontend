/** Validate an ISO 3166-1 alpha-2 code before selecting a bundled SVG flag. */
export function countryFlagCode(countryCode: string | null | undefined): string | null {
  const code = countryCode?.trim().toUpperCase();
  if (!code || !/^[A-Z]{2}$/.test(code)) return null;
  return code;
}
