import { cn } from "@/lib/utils";
import { countryFlagCode } from "@/lib/country-flag";

/** Local SVG flag from flag-icons; never relies on OS emoji glyph support. */
export function CountryFlag({ countryCode, name, className, decorative = false }: { countryCode?: string | null; name: string; className?: string; decorative?: boolean }) {
  const code = countryFlagCode(countryCode);
  if (!code) return null;
  return <span role={decorative ? undefined : "img"} aria-hidden={decorative || undefined} aria-label={decorative ? undefined : `علم ${name}`} className={cn("fi shrink-0 bg-center bg-no-repeat", `fi-${code.toLowerCase()}`, className)} />;
}
