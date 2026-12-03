import type { CountryInformationItem } from "@/components/public/country-information";
import type { CountryStudyGuidePanel } from "@/components/public/country-study-guide";
import { homeCardText } from "@/lib/homepage-card-content";
import type { Country, CountryStudyGuideSection } from "@/lib/api-client/public-content";

export const countryFactTitles = ["لغة الدراسة", "التكاليف الدراسية", "متطلبات القبول", "مواعيد التقديم"] as const;

// Frontend presentation slots, not fields inferred from detailsAr or a future API.
export function completeCountryFacts(items: readonly CountryInformationItem[] = []) {
  return countryFactTitles.map((title) => ({ title, value: homeCardText(items.find((item) => item.title === title || (title === "مواعيد التقديم" && item.title === "مواعيد الدراسة"))?.value, title) }));
}

/** Map only documented public country facts; never infer facts from the overview. */
export function countryInformation(country: Country): CountryInformationItem[] {
  return [
    { title: "لغة الدراسة", value: country.studyLanguageAr ?? "" },
    { title: "التكاليف الدراسية", value: country.tuitionSummaryAr ?? "" },
    { title: "متطلبات القبول", value: country.admissionSummaryAr ?? "" },
    { title: "مواعيد التقديم", value: country.applicationDatesSummaryAr ?? "" },
  ];
}

const guideSections: Array<{ section: CountryStudyGuideSection; title: string }> = [
  { section: "ACADEMIC_SYSTEM", title: "نظام الدراسة والتخصصات" },
  { section: "ADMISSION_DOCUMENTS", title: "القبول والوثائق المطلوبة" },
  { section: "COSTS_STUDENT_LIFE", title: "التكاليف والحياة الطلابية" },
];

/** Presentation-only Demo content; Live records use the published studyGuide entries below. */
export function approvedCountryGuide(name: string): CountryStudyGuidePanel[] {
  return [
    { section: "ACADEMIC_SYSTEM", title: "نظام الدراسة والتخصصات", content: `في نموذج التخطيط للدراسة في ${name}، ابدأ بتحديد المرحلة والتخصص ثم قارن لغة التدريس والمقررات، بدل الاكتفاء باسم الجامعة.` },
    { section: "ADMISSION_DOCUMENTS", title: "القبول والوثائق المطلوبة", content: `جهّز ملف متابعة للتخصصات التي تهتم بها في ${name}، دون افتراض أن جميع الجامعات تطلب الوثائق نفسها.` },
    { section: "COSTS_STUDENT_LIFE", title: "التكاليف والحياة الطلابية", content: `ابنِ نموذج ميزانية لوجهتك في ${name} بعد اختيار المدينة والتخصص. لا يتضمن العرض أرقامًا مالية معتمدة.` },
  ];
}

/** Map only the fixed, published public-study-guide sections; no copy is inferred from detailsAr. */
export function countryStudyGuide(country: Country): CountryStudyGuidePanel[] {
  const entries = country.studyGuide ?? [];
  return guideSections.flatMap(({ section, title }) => {
    const entry = entries.find((item) => item.section === section && item.titleAr.trim() && item.bodyAr.trim());
    return entry ? [{ section, title: entry.titleAr, content: entry.bodyAr }] : [];
  });
}
