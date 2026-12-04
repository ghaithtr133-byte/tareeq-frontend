import { CountryFlag } from "@/components/public/country-flag";

/** Compatibility wrapper for scholarship and university metadata. */
export function ScholarshipCountryFlag({ name, countryCode }: { slug: string; name: string; countryCode?: string | null }) {
  return <CountryFlag countryCode={countryCode} name={name} className="h-6 w-9 rounded-[3px] shadow-sm" />;
}
