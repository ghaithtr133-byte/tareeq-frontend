import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { DestinationCountry } from "@/lib/study-abroad-directory-data";
import { StudyAbroadImage } from "@/components/public/study-abroad-image";
import { BalancedCardGrid } from "@/components/ui/balanced-card-grid";
import { CountryFlag } from "@/components/public/country-flag";

export function StudyAbroadCountryCards({ countries }: { countries: DestinationCountry[] }) {
  return <BalancedCardGrid className="mt-3" columns={{ md: 2, lg: 3 }}>
    {countries.map((country) => (
      <article key={country.id} className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_12px_30px_-25px_rgba(8,43,80,0.42)] transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-[#C8A253] hover:shadow-[0_20px_42px_-24px_rgba(8,43,80,0.48)] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#C8A253] motion-reduce:transform-none motion-reduce:transition-none">
        <Link href={`/study-abroad/${encodeURIComponent(country.slug)}`} draggable={false} className="flex h-full flex-1 flex-col focus-visible:outline-none" aria-label={`تفاصيل الدراسة في ${country.nameAr}`}>
          <div className="relative block aspect-[16/9] overflow-hidden bg-[#EAF0F6]">
            <StudyAbroadImage key={country.imageUrl} src={country.imageUrl} alt={country.imageAltAr || `مشهد من ${country.nameAr}`} unavailableLabel="صورة الوجهة (غير متوفر حالياً)" />
            {country.featured ? <span className="absolute right-4 top-4 rounded-full bg-[#C8A253] px-3 py-1 text-xs font-bold text-[#082B50] shadow-sm">وجهة مميزة</span> : null}
          </div>
          <div className="flex flex-1 flex-col p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="min-w-0 text-xl font-extrabold text-[#082B50] transition-colors group-hover:text-[#A47B2D]">{country.nameAr}</h2>
              <CountryFlag countryCode={country.countryCode} name={country.nameAr} className="h-6 w-9 rounded-[3px] shadow-sm" />
            </div>
            <p className="mt-3 min-h-14 line-clamp-2 text-sm leading-7 text-[#607185]">{country.introductionAr}</p>
            <span className="mt-auto inline-flex min-h-11 items-center gap-2 pt-5 text-sm font-bold text-[#17669C] transition-colors group-hover:text-[#A47B2D]">استكشف الوجهة <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-1 motion-reduce:transform-none motion-reduce:transition-none" aria-hidden="true" /></span>
          </div>
        </Link>
      </article>
    ))}
  </BalancedCardGrid>;
}
