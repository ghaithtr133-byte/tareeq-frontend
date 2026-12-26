import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { getUniversityDetail } from "@/lib/api-client/university-detail";
import { loadUniversityScholarships, loadUniversityPrograms, loadUniversityAdmissions, loadUniversityGallery, loadUniversityFaqs } from "@/lib/api-client/university-detail-actions";
import { ApiError } from "@/lib/api-client/error";
import { Container } from "@/components/layout/container";
import { HomeSectionError } from "@/components/home/home-section-error";
import { UniversityDetails, UniversityHeroLogo } from "@/components/public/university-details";
import { UniversityDirectoryImage } from "@/components/public/university-directory-image";
import { ScholarshipCountryFlag } from "@/components/public/scholarship-country-flag";
import { demoUniversityDetails } from "@/lib/mocks/university-detail-fixtures";
import { isPublicDemoMode } from "@/lib/public-content-mode";
import { emptyUniversityContent } from "@/lib/university-details";
import { createPageMetadata } from "@/lib/seo";
import { innerPageHero } from "@/lib/inner-page-hero";
import { detailUnavailable, type LiveDetailSections } from "@/lib/university-detail-live";
import { approvedHomeCardCopy, homeCardText } from "@/lib/homepage-card-content";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    const university = await getUniversityDetail(slug);
    return createPageMetadata(university.seoTitleAr ?? university.nameAr, university.seoDescriptionAr ?? university.overviewAr, {
      index: true, pathname: `/universities/${university.slug}`, imageUrl: isPublicDemoMode() ? undefined : university.imageUrl, publishedAt: university.publishedAt,
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return createPageMetadata("الجامعة", "معلومات الجامعة المنشورة لدى طريق الأكاديمية.");
  }
}

export default async function UniversityDetailPage({ params }: Props) {
  const { slug } = await params;
  let university;
  try { university = await getUniversityDetail(slug); }
  catch (error) { if (error instanceof ApiError && error.status === 404) notFound(); }
  if (!university) return <main><Container className="py-12"><HomeSectionError title="تعذّر تحميل معلومات الجامعة" description="حدثت مشكلة أثناء جلب المعلومات. يرجى المحاولة مجدداً." /></Container></main>;
  const demo = isPublicDemoMode();
  // No inference from missing Backend fields and no automatic Live-to-Demo fallback.
  const content = demo ? demoUniversityDetails(university) : emptyUniversityContent();
  const original = !demo ? approvedHomeCardCopy("universities", university.slug, university.nameAr) : undefined;
  // Independent collections fail in isolation; no Live-to-Demo substitution.
  const [related, programs, admissions, gallery, faqs] = await Promise.all([
    loadUniversityScholarships(university.slug, 1),
    demo ? Promise.resolve(null) : loadUniversityPrograms(university.slug),
    demo ? Promise.resolve(null) : loadUniversityAdmissions(university.slug),
    demo ? Promise.resolve(null) : loadUniversityGallery(university.slug),
    demo ? Promise.resolve(null) : loadUniversityFaqs(university.slug),
  ]);
  const live: LiveDetailSections | undefined = programs && admissions && gallery && faqs ? { programs, admissions, gallery, faqs } : undefined;
  return <main className="bg-[#F5F8FC] pb-6 sm:pb-10 lg:pb-12">
    <section aria-labelledby="university-title" className="relative isolate overflow-hidden border-b bg-gradient-to-l from-[#F5F8FC] to-[#EDF3F8]">
      <div className="pointer-events-none absolute inset-y-0 left-0 -z-10 w-full overflow-hidden bg-[#EAF0F6] opacity-20 md:w-[54%] md:opacity-100">
        {demo || !university.imageUrl ? <div className="relative h-full w-full"><Image src="/images/universities/university-guide-illustration.png" alt="رسم أكاديمي توضيحي، وليس صورة للحرم الجامعي" fill preload sizes="(min-width: 768px) 54vw, 100vw" className="object-contain" /></div> : <UniversityDirectoryImage src={university.imageUrl} alt={university.imageAltAr || university.nameAr} unavailableLabel={detailUnavailable("صورة الجامعة")} className="h-full w-full" sizes="(min-width: 768px) 54vw, 100vw" preload />}
        <span className="absolute inset-0 bg-gradient-to-l from-[#F5F8FC] via-[#F5F8FC]/70 to-[#F5F8FC]/30 md:via-[#F5F8FC]/20 md:to-transparent" />
      </div>
      <Container className={innerPageHero.content}>
        <nav aria-label="مسار التنقل" className={innerPageHero.breadcrumb}><ol className="flex flex-wrap items-center gap-x-2 gap-y-1"><li><Link href="/" className="rounded hover:text-primary focus-visible:outline-2 focus-visible:outline-accent">الرئيسية</Link></li><li aria-hidden="true">/</li><li><Link href="/universities" className="rounded hover:text-primary focus-visible:outline-2 focus-visible:outline-accent">الجامعات</Link></li><li aria-hidden="true">/</li><li aria-current="page">{university.nameAr}</li></ol></nav>
        <div className="min-w-0 md:w-[60%]">
            <div className="flex items-start gap-3 sm:gap-4"><UniversityHeroLogo src={content.logo} name={university.nameAr} /><div className="min-w-0"><h1 id="university-title" className={innerPageHero.title}>{university.nameAr}</h1>{university.nameEn ? <p dir="ltr" className="mt-1 text-right text-sm leading-6 text-primary/85 [overflow-wrap:anywhere] sm:text-base">{university.nameEn}</p> : null}</div></div>
            <p className="mt-3 line-clamp-2 text-sm leading-7 text-muted-foreground">{university.overviewAr || detailUnavailable("نبذة الجامعة")}</p>
            <dl className="mt-4 flex flex-wrap gap-3 text-sm">
              <div className="flex min-w-0 items-center gap-3 rounded-xl border bg-white px-4 py-2.5"><ScholarshipCountryFlag slug={university.country?.slug ?? ""} name={university.country?.nameAr ?? "الدولة"} countryCode={university.country?.countryCode} /><div><dt className="text-xs text-muted-foreground">الدولة</dt><dd className="mt-1 font-bold text-primary">{homeCardText(university.country?.nameAr, "الدولة", original?.country)}</dd></div></div>
              <div className="flex min-w-0 items-center gap-3 rounded-xl border bg-white px-4 py-2.5"><MapPin className="size-5 text-accent" aria-hidden="true" /><div><dt className="text-xs text-muted-foreground">المدينة</dt><dd className="mt-1 font-bold text-primary">{homeCardText(university.cityAr, "المدينة", original?.city)}</dd></div></div>
            </dl>
        </div>
        {content.logo ? <p className="mt-2 text-xs leading-6 text-muted-foreground">شعار جامعة بوخارست: <a href="https://commons.wikimedia.org/wiki/File:Logo_Universitatea_din_Bucure%C8%99ti.svg" target="_blank" rel="noreferrer" className="underline">جامعة بوخارست</a>، بدون تعديل، <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer" className="underline">CC BY 3.0</a>.</p> : null}
      </Container>
    </section>
    <Container className="pt-5"><UniversityDetails key={`${demo}-${university.id}`} university={university} content={content} demo={demo} live={live} initialScholarships={related.ok ? related.data : null} /></Container>
  </main>;
}
