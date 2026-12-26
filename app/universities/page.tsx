import Image from "next/image";
import universitiesHero from "@/public/images/universities/universities-hero.png";
import Link from "next/link";
import { BalancedCardGrid } from "@/components/ui/balanced-card-grid";
import { ArrowLeft } from "lucide-react";
import { getCountries, getUniversities } from "@/lib/api-client/public-content";
import { redirect } from "next/navigation";
import { EmptyState, ErrorState } from "@/components/ui/content-state";
import { getUniversityFilterOptions } from "@/lib/api-client/university-directory";
import { joinDirectoryCountries, liveUniversityFilters, parseDirectoryCountries, parseDirectoryUniversities, type DirectoryFilterGroup } from "@/lib/university-directory-data";
import { Container } from "@/components/layout/container";
import { PaginationLinks } from "@/components/public/public-content";
import {
  UniversityDirectoryFilters,
  UniversitySort,
} from "@/components/public/university-directory-filters";
import {
  DirectoryScholarshipCard,
  DirectoryUniversityCard,
} from "@/components/public/university-directory-cards";
import { UniversityRelatedScholarships } from "@/components/public/university-related-scholarships";
import { LiveUniversityRelatedScholarships } from "@/components/public/live-university-related-scholarships";
import { loadRelatedUniversityScholarships } from "@/lib/api-client/university-related-scholarships";
import { universityScholarshipParams } from "@/lib/university-related-scholarships";
import { ConsultationCta, consultationActionClass } from "@/components/public/consultation-cta";
import { isPublicDemoMode } from "@/lib/public-content-mode";
import {
  type RouteSearchParams,
  universitiesParams,
} from "@/lib/public-search-params";
import { createPageMetadata } from "@/lib/seo";
import { innerPageHero } from "@/lib/inner-page-hero";
import type { DemoDirectoryFilters } from "@/lib/university-directory-demo";
import { createWhatsappUrl } from "@/lib/whatsapp";
import { getFeaturedFirstPage } from "@/lib/featured-first-pagination";

export const dynamic = "force-dynamic";
const pageContainerClass = "2xl:max-w-[112rem]";
export const metadata = createPageMetadata(
  "الجامعات",
  "استكشف الجامعات المنشورة لدى طريق الأكاديمية.",
  { index: true, pathname: "/universities" },
);

const demoLabels: Record<keyof DemoDirectoryFilters, string> = {
  major: "التخصص",
  level: "المستوى الدراسي",
  language: "لغة الدراسة",
  city: "المدينة",
  type: "نوع الجامعة",
};

export default async function UniversitiesPage({
  searchParams,
}: {
  searchParams: Promise<RouteSearchParams>;
}) {
  const raw = await searchParams;
  const parsed = universitiesParams(raw);
  const demo = isPublicDemoMode();
  const demoApi = demo ? await import("@/lib/university-directory-demo") : null;
  const params = {
    search: parsed.search,
    country: parsed.country,
    featured: parsed.featured,
    sort: parsed.sort ?? "newest",
    page: parsed.page,
    limit: 6,
    ...(!demo ? liveUniversityFilters(raw) : {}),
  } as const;
  const demoFilters: DemoDirectoryFilters = {};
  if (demo)
    for (const key of Object.keys(
      demoLabels,
    ) as (keyof DemoDirectoryFilters)[]) {
      const value = typeof raw[key] === "string" ? raw[key] : "";
      if (demoApi?.demoFilterOptions[key].some(([option]) => option === value))
        demoFilters[key] = value;
    }
  const hasMeaningfulCriteria = Boolean(
    params.search ||
    params.country ||
    params.featured ||
    (!demo && Object.values(liveUniversityFilters(raw)).some(Boolean)) ||
    Object.values(demoFilters).some(Boolean),
  );
  const demoRelatedResult = demo
    ? demoApi!.getDemoDirectory(params, demoFilters, hasMeaningfulCriteria)
    : null;
  const [universityResponse, countryResponse, facetResponse] = await Promise.allSettled([
    getFeaturedFirstPage(params, (request) => demo
      ? Promise.resolve(demoApi!.getDemoDirectory(request, demoFilters).universities)
      : getUniversities(request).then(parseDirectoryUniversities),
    ),
    getCountries({ limit: 50, sort: "manual" }).then(parseDirectoryCountries),
    demo ? Promise.resolve([] as DirectoryFilterGroup[]) : getUniversityFilterOptions(params),
  ]);
  const countries =
    countryResponse.status === "fulfilled" ? countryResponse.value.items : [];
  const groups: DirectoryFilterGroup[] = [
    {
      key: "country",
      label: "الدولة",
      options: countries.map(
        (country) => [country.slug, country.nameAr] as const,
      ),
      unavailable: countryResponse.status === "rejected" ? "تعذر تحميل الدول حالياً" : countries.length ? undefined : "لا توجد دول منشورة حالياً",
    },
    ...(demo
      ? (Object.keys(demoLabels) as (keyof DemoDirectoryFilters)[]).map(
          (key) => ({
            key,
            label: demoLabels[key],
            options: demoApi!.demoFilterOptions[key],
          }),
        )
      : facetResponse.status === "fulfilled" ? facetResponse.value : Object.entries(demoLabels).map(([key, label]) => ({ key: key === "level" ? "studyLevel" : key === "type" ? "universityType" : key, label, options: [], unavailable: "تعذر تحميل خيارات التصفية حالياً" }))),
  ];
  const values: Record<string, string> = {
    search: params.search ?? "",
    country: params.country ?? "",
    featured: params.featured ?? "",
    sort: params.sort,
    ...demoFilters,
    ...(!demo ? Object.fromEntries(Object.entries(liveUniversityFilters(raw)).map(([key, value]) => [key, value ?? ""])) : {}),
  };
  const paginationParams: RouteSearchParams = { ...values };
  const universities =
    universityResponse.status === "fulfilled" ? joinDirectoryCountries(universityResponse.value, countries) : null;
  const relatedDirectory =
    demo &&
    hasMeaningfulCriteria &&
    universities?.pagination.total &&
    demoRelatedResult
      ? demoRelatedResult
      : null;
  const retryQuery = new URLSearchParams(
    Object.entries({ ...values, ...(params.page ? { page: String(params.page) } : {}) }).filter(([, value]) => value),
  ).toString();
  if (universities && universities.pagination.totalPages > 0 && (params.page ?? 1) > universities.pagination.totalPages) {
    const query = new URLSearchParams(Object.entries({ ...values, page: String(universities.pagination.totalPages) }).filter(([, value]) => value));
    redirect(`/universities?${query}`);
  }
  const showLiveRelated = !demo && hasMeaningfulCriteria && !!universities?.pagination.total;
  const liveRelated = showLiveRelated ? await loadRelatedUniversityScholarships(params, 1) : null;

  return (
    <main className="bg-[#F8FAFC]">
      <section
        aria-labelledby="directory-title"
        className="relative isolate overflow-hidden border-b border-[#E7ECF2] bg-gradient-to-l from-[#FAFBFC] via-[#F4F8FB] to-[#EDF4F9]"
      >
        <div className="pointer-events-none absolute inset-y-0 left-0 -z-10 w-1/2 opacity-25 md:w-[42%] md:opacity-100" aria-hidden="true">
          <Image src={universitiesHero} alt="" fill loading="eager" sizes="(min-width: 768px) 42vw, 50vw" className="object-cover object-left-center" />
          <div className="absolute inset-0 bg-gradient-to-l from-[#F4F8FB] via-[#F4F8FB]/15 to-transparent" />
        </div>
        <Container className={`${pageContainerClass} ${innerPageHero.content}`}>
          <nav aria-label="مسار التنقل" className={innerPageHero.breadcrumb}>
            <Link href="/" className="hover:text-[#A47B2D]">الرئيسية</Link>
            <span className="mx-2 text-[#C8A253]" aria-hidden="true">/</span>
            <span aria-current="page" className="font-bold text-[#082B50]">الجامعات</span>
          </nav>
          <div className="pb-1 md:w-[58%] md:pb-2">
            <p className="mb-1 text-sm font-bold text-[#A47B2D]">اكتشف خياراتك</p>
            <h1 id="directory-title" className={innerPageHero.title}>
              الدليل الجامعي الشامل
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-[#52647A] sm:text-base sm:leading-8">
              استكشف الجامعات المنشورة وقارن الخيارات المتاحة لتختار ما يناسب
              رحلتك الدراسية.
            </p>
          </div>
        </Container>
      </section>
      <Container className={`${pageContainerClass} pb-6 pt-3 sm:pb-10 sm:pt-4 lg:pb-12`}>
        <div className="grid gap-7 lg:grid-cols-[18rem_minmax(0,1fr)] xl:grid-cols-[19rem_minmax(0,1fr)]">
          <UniversityDirectoryFilters values={values} groups={groups} filterError={countryResponse.status === "rejected" || facetResponse.status === "rejected"} />
          <section
            aria-labelledby="university-results-title"
            className="min-w-0"
          >
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E1E8EF] pb-5">
              <div className="min-w-0">
                <h2
                  id="university-results-title"
                  className="text-2xl font-bold text-[#082B50] sm:text-3xl"
                >
                  الجامعات
                </h2>
                {universities ? (
                  <p className="py-4 text-sm text-muted-foreground">
                    تم العثور على{" "}
                    <strong className="font-bold text-[#17669C]">
                      {universities.pagination.total}
                    </strong>{" "}
                    جامعات
                  </p>
                ) : null}
              </div>
              <UniversitySort value={values.sort} values={values} />
            </div>
            {!universities ? (
              <ErrorState className="mt-8" variant="section" title="يتعذر تحميل الجامعات حاليًا" description="تعذر الاتصال بمصدر المحتوى. حاول مرة أخرى." action={<a
                  href={
                    retryQuery ? `/universities?${retryQuery}` : "/universities"
                  }
                  className="mt-4 inline-flex min-h-11 items-center font-bold text-[#17669C]"
                >
                  إعادة المحاولة
                </a>} />
            ) : universities.items.length ? (
              <BalancedCardGrid className="mt-7" columns={{ sm: 2, xl: 3 }}>
                {universities.items.map((item) => (
                  <DirectoryUniversityCard
                    key={item.id}
                    university={item}
                    demo={demo}
                  />
                ))}
              </BalancedCardGrid>
            ) : (
              <EmptyState className="mt-7" variant="section" title={hasMeaningfulCriteria ? "لا توجد جامعات تطابق البحث" : "لا توجد جامعات منشورة حالياً"} description={hasMeaningfulCriteria ? "جرّب تغيير معايير البحث أو مسح الفلاتر." : "ستظهر الجامعات هنا عند نشرها."} action={hasMeaningfulCriteria ? <Link
                  href="/universities"
                  className="mt-4 inline-flex min-h-11 items-center text-sm font-bold text-[#17669C]"
                >
                  مسح الفلاتر
                </Link> : undefined} />
            )}
            {demo &&
            universities?.items.some(
              (item) => item.id === "demo-university-bucharest",
            ) ? (
              <p className="mt-5 text-xs leading-6 text-[#607185]">
                شعار جامعة بوخارست:{" "}
                <a
                  href="https://commons.wikimedia.org/wiki/File:Logo_Universitatea_din_Bucure%C8%99ti.svg"
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  جامعة بوخارست
                </a>
                ، بدون تعديل،{" "}
                <a
                  href="https://creativecommons.org/licenses/by/3.0/"
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  CC BY 3.0
                </a>
                .
              </p>
            ) : null}
            {universities ? (
              <PaginationLinks
                pathname="/universities"
                params={paginationParams}
                pagination={universities.pagination}
              />
            ) : null}
          </section>
        </div>
        {relatedDirectory || showLiveRelated ? (
          <section
            aria-labelledby="related-scholarships-title"
            className="mt-14 border-t border-[#DFE6ED] pt-10"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2
                  id="related-scholarships-title"
                  className="text-2xl font-bold text-[#082B50]"
                >
                  المنح المرتبطة بالجامعات
                </h2>
                <p className="mt-2 text-sm leading-7 text-[#52647A]">
                  {demo ? "أمثلة تجريبية مرتبطة بالجامعات المطابقة للبحث." : "المنح المرتبطة بالجامعات المطابقة للبحث."}
                </p>
              </div>
              <Link
                href="/scholarships"
                className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[#17669C]"
              >
                عرض جميع المنح{" "}
                <ArrowLeft className="size-4" aria-hidden="true" />
              </Link>
            </div>
            {!relatedDirectory ? <LiveUniversityRelatedScholarships key={JSON.stringify(universityScholarshipParams(params, 1))} criteria={params} initial={liveRelated?.ok ? liveRelated.data : null} countries={countries} universities={universities?.items ?? []} /> : relatedDirectory.scholarships.length ? (
              <UniversityRelatedScholarships
                key={JSON.stringify({
                  search: params.search,
                  country: params.country,
                  featured: params.featured,
                  ...demoFilters,
                })}
                cards={relatedDirectory.scholarships.map((item) => (
                  <DirectoryScholarshipCard
                    key={item.id}
                    scholarship={item}
                    university={relatedDirectory.matchingUniversities.find(
                      (university) => university.id === item.universityId,
                    )}
                  />
                ))}
              />
            ) : (
              <div className="mt-6 rounded-xl border border-[#E2E8F0] bg-white px-5 py-5 text-sm leading-7 text-[#52647A]">
                <p>
                  لا تتوفر حالياً منح دراسية مرتبطة بالجامعات المطابقة لبحثك.
                </p>
                <Link
                  href="/scholarships"
                  className="mt-3 inline-flex min-h-11 items-center font-bold text-[#17669C] hover:text-[#A47B2D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8A253]"
                >
                  استكشف جميع المنح الدراسية
                </Link>
              </div>
            )}
          </section>
        ) : null}
        <ConsultationCta className="mt-8" titleId="directory-contact-title" eyebrow="خطوتك التالية" title="هل تحتاج مساعدة في اختيار الجامعة؟" description="تواصل معنا لترتيب خياراتك الأكاديمية." backgroundImage="/images/footer/footer-skyline.png" action={
            <a
              href={createWhatsappUrl(
                "مرحبًا، أود المساعدة في اختيار الجامعة المناسبة.",
              )}
              target="_blank"
              rel="noreferrer"
              className={consultationActionClass}
            >
              تواصل عبر واتساب <ArrowLeft className="size-4" aria-hidden="true" />
            </a>
        } />
      </Container>
    </main>
  );
}
