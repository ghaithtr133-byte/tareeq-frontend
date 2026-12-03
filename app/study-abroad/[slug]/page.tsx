import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getPublishedCountry, getCountryFaqs, countrySlugIsValid } from "@/lib/api-client/country-details";
import { ApiError } from "@/lib/api-client/error";
import { Container } from "@/components/layout/container";
import { ErrorState } from "@/components/ui/content-state";
import { CountryDetails } from "@/components/public/country-details";
import { isPublicDemoMode } from "@/lib/public-content-mode";
import { createPageMetadata } from "@/lib/seo";
import { countryInformation } from "@/lib/country-detail-content";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!countrySlugIsValid(slug)) notFound();
  try {
    const country = await getPublishedCountry(slug);
    return createPageMetadata(country.seoTitleAr ?? `الدراسة في ${country.nameAr}`, country.seoDescriptionAr ?? country.introductionAr, { index: true, pathname: `/study-abroad/${encodeURIComponent(country.slug)}`, imageUrl: country.imageUrl, publishedAt: country.publishedAt });
  } catch (error) { if (error instanceof ApiError && error.status === 404) notFound(); return createPageMetadata("وجهة الدراسة", "معلومات وجهة الدراسة المنشورة لدى طريق الأكاديمية."); }
}

export default async function DestinationPage({ params }: Props) {
  const { slug } = await params;
  if (!countrySlugIsValid(slug)) notFound();
  let country;
  try { country = await getPublishedCountry(slug); } catch (error) { if (error instanceof ApiError && error.status === 404) notFound(); }
  if (!country) return <main className="bg-[#F8FAFC] py-10"><Container><ErrorState title="يتعذر تحميل معلومات الدولة حالياً" description="يرجى المحاولة مجدداً؛ لم نعرض بيانات تجريبية بدلاً من المحتوى المنشور." variant="section" action={<a href={`/study-abroad/${encodeURIComponent(slug)}`}>إعادة المحاولة</a>} /></Container></main>;
  // Facts and the three fixed study-guide sections are included in the published country response.
  // Country-specific FAQ failures remain isolated from the country content.
  const demoDetails = isPublicDemoMode() ? (await import("@/lib/mocks/country-details-fixtures")).getDemoCountryDetails(country) : null;
  // Overview media is optional. Live uses only the documented country field;
  // publication attribution is not part of that contract, so none is invented.
  const overviewImage = demoDetails?.overviewImage ?? (country.overviewImageUrl ? { src: country.overviewImageUrl, alt: country.overviewImageAltAr || "وصف صورة النظرة العامة (غير متوفر حالياً)" } : null);
  const faqs = isPublicDemoMode() ? undefined : await getCountryFaqs(country);
  return <CountryDetails country={country} demoDetails={demoDetails} overviewImage={overviewImage} information={demoDetails ? undefined : countryInformation(country)} faqResult={faqs} />;
}
