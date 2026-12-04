"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { filterUniversityPrograms, normalizeProgramText, programTuition, type UniversityProgram } from "@/lib/university-details";
import { createWhatsappUrl } from "@/lib/whatsapp";
import type { ProgramFilters } from "@/lib/university-details";
import { directoryLanguages, directoryStudyLevels } from "@/lib/university-directory-data";
import { EmptyState } from "@/components/ui/content-state";
import { BalancedCardGrid } from "@/components/ui/balanced-card-grid";

const control = "min-h-11 w-full min-w-0 rounded-lg border bg-white text-sm text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const standardControl = `${control} px-3`;
const searchControl = `${control} pl-3 pr-10`;
const emptyFilters = { search: "", level: "", language: "", faculty: "" };

export function UniversityPrograms({ programs, university, demo, server }: { programs: UniversityProgram[]; university: string; demo: boolean; server?: { filters: ProgramFilters; onFilters: (filters: ProgramFilters) => void; total: number; pending?: boolean; failed?: boolean; catalogue?: UniversityProgram[] } }) {
  const [localFilters, setLocalFilters] = useState(emptyFilters);
  const filters = server?.filters ?? localFilters;
  const setFilters = server?.onFilters ?? setLocalFilters;
  const levels = server ? Object.keys(directoryStudyLevels) : [...new Set(programs.map((program) => program.level))];
  const languages = server ? Object.keys(directoryLanguages) : [...new Set(programs.flatMap((program) => program.language ? [program.language] : []))];
  // The Public API has no faculty/major facets. Only expose selectable catalogues when
  // this university's complete program result fits in the already loaded response.
  const catalogue = server?.catalogue ?? programs;
  const hasCompleteCatalogue = !server || Boolean(server.catalogue);
  const faculties = [...new Set(catalogue.flatMap((program) => program.faculty ? [program.faculty] : []))];
  const majorOptions = [...new Set(catalogue
    .filter((program) => !filters.faculty || program.faculty === filters.faculty)
    .flatMap((program) => [program.name, program.nameEn, program.academicMajor].filter((name): name is string => Boolean(name))))];
  const visible = server ? programs : filterUniversityPrograms(programs, filters);
  const fee = (program: UniversityProgram) => {
    const seen = new Set<string>();
    const schedules = [...(program.tuition ? [program.tuition] : []), ...(program.tuitionHistory ?? [])].filter((item) => {
      const key = JSON.stringify(item); if (seen.has(key)) return false; seen.add(key); return true;
    });
    return schedules.length ? schedules.map(programTuition).join("؛ ") : demo ? programTuition(null) : "الرسوم الدراسية (غير متوفر حالياً)";
  };
  function updateFaculty(faculty: string) {
    const nextMajors = new Set(catalogue
      .filter((program) => !faculty || program.faculty === faculty)
      .flatMap((program) => [program.name, program.nameEn, program.academicMajor].filter((name): name is string => Boolean(name)))
      .map(normalizeProgramText));
    const selectedMajor = normalizeProgramText(filters.search);
    setFilters({ ...filters, faculty, search: selectedMajor && !nextMajors.has(selectedMajor) ? "" : filters.search });
  }
  function inquiry(program: UniversityProgram) {
    return <a href={createWhatsappUrl(`مرحبًا، أود الاستفسار عن ${program.name} في ${university}.`)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-accent px-3 text-sm font-bold text-primary hover:bg-accent/10 focus-visible:outline-2 focus-visible:outline-accent" aria-label={`استفسر عن ${program.name} عبر واتساب (يفتح في نافذة جديدة)`}>استفسر عبر واتساب</a>;
  }
  function verification(program: UniversityProgram) {
    if (!program.officialSourceUrl && !program.verifiedAt) return null;
    const verified = program.verifiedAt ? `تم التحقق: ${new Intl.DateTimeFormat("ar", { dateStyle: "medium" }).format(new Date(program.verifiedAt))}` : null;
    return <div className="space-y-1 text-xs leading-6 text-muted-foreground">
      {program.officialSourceUrl ? <a href={program.officialSourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex rounded font-bold text-primary underline underline-offset-4 hover:text-accent focus-visible:outline-2 focus-visible:outline-accent">المصدر الرسمي</a> : null}
      {verified ? <p>{verified}</p> : null}
    </div>;
  }
  return <>
    <h2 className="text-xl font-bold leading-8 text-primary sm:text-2xl">التخصصات والرسوم</h2>
    {!programs.length && !server ? <div className="mt-4 rounded-xl bg-muted/70 p-5 text-sm leading-8 text-muted-foreground">لا تتوفر حاليًا بيانات منشورة عن التخصصات والرسوم لهذه الجامعة. يمكنك الاستفسار عبر بطاقة التواصل؛ لا يعني ذلك عدم وجود تخصصات.</div> : <>
      {demo ? <p className="mt-3 rounded-lg bg-[#FBF5E9] p-3 text-xs leading-6 text-[#73551E]">تخصصات ورسوم خيالية للعرض التجريبي فقط، وليست معلومات أو أسعارًا رسمية للجامعة. تُذكر فترة الرسوم فقط عند توفرها في المثال.</p> : null}
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="المستوى الدراسي">
        {["", ...levels].map((level) => <button type="button" key={level} aria-pressed={filters.level === level} onClick={() => setFilters({ ...filters, level })} className={`min-h-11 rounded-full border px-4 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${filters.level === level ? "border-primary bg-primary text-white" : "bg-muted/40 text-primary hover:bg-accent/10"}`}>{server && level ? directoryStudyLevels[level as keyof typeof directoryStudyLevels] : level || "جميع المراحل"}</button>)}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="relative block min-w-0"><span className="sr-only">ابحث عن تخصص</span><Search className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" /><input type="search" role={hasCompleteCatalogue && majorOptions.length ? "combobox" : undefined} list={hasCompleteCatalogue && majorOptions.length ? "university-major-options" : undefined} aria-label="ابحث عن تخصص" value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} placeholder={hasCompleteCatalogue && majorOptions.length ? "اختر أو ابحث عن تخصص…" : "ابحث عن تخصص…"} className={searchControl} />{hasCompleteCatalogue && majorOptions.length ? <datalist id="university-major-options">{majorOptions.filter((major) => !filters.search || normalizeProgramText(major).includes(normalizeProgramText(filters.search))).map((major) => <option key={major} value={major} />)}</datalist> : null}</label>
        {languages.length ? <label className="block min-w-0"><span className="sr-only">لغة الدراسة</span><select aria-label="لغة الدراسة" value={filters.language} onChange={(event) => setFilters({ ...filters, language: event.target.value })} className={standardControl}><option value="">لغة الدراسة: الكل</option>{languages.map((language) => <option key={language} value={language}>{server ? directoryLanguages[language as keyof typeof directoryLanguages] : language}</option>)}</select></label> : null}
        {hasCompleteCatalogue && faculties.length ? <label className="block min-w-0"><span className="sr-only">الكلية</span><select aria-label="الكلية" value={filters.faculty} onChange={(event) => updateFaculty(event.target.value)} className={standardControl}><option value="">جميع الكليات</option>{faculties.map((faculty) => <option key={faculty} value={faculty}>{faculty}</option>)}</select></label> : null}
      </div>
      <div className="my-3 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground"><p role="status">{server?.pending ? "جارٍ تحديث النتائج…" : server?.failed ? "تعذّر تحديث النتائج" : `${server?.total ?? visible.length} تخصص في النتائج`}</p>{Object.values(filters).some(Boolean) ? <button type="button" onClick={() => setFilters(emptyFilters)} className="min-h-11 rounded px-2 font-bold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-accent">مسح الفلاتر</button> : null}</div>
      {!visible.length ? server?.pending || server?.failed ? null : <EmptyState title="لا تتوفر تخصصات مطابقة حالياً" description="لا تتوفر حاليًا بيانات منشورة عن التخصصات المطابقة لهذه الجامعة. جرّب تغيير الفلاتر أو الاستفسار عبر بطاقة التواصل." /> : <>
        <div className="hidden xl:block"><table className="w-full table-fixed text-right text-sm leading-7"><caption className="sr-only">تخصصات {university} والرسوم المتوفرة</caption><thead className="bg-[#EEF2F7] text-primary"><tr>{["التخصص", "الكلية", "لغة الدراسة", "مدة الدراسة", "الرسوم الدراسية", "الاستفسار"].map((label) => <th key={label} scope="col" className="p-2 font-bold">{label}</th>)}</tr></thead><tbody>{visible.map((program) => <tr key={program.id} className="border-b align-top odd:bg-[#FAFBFD] [&>td]:break-words [&>td]:p-2"><th scope="row" className="break-words p-2 font-bold text-primary">{program.name}{program.nameEn && program.nameEn !== program.name ? <span dir="ltr" className="mt-1 block text-xs font-normal text-muted-foreground">{program.nameEn}</span> : null}{program.academicMajor && program.academicMajor !== program.name ? <span className="mt-1 block text-xs font-normal text-muted-foreground">{program.academicMajor}</span> : null}<span className="block text-xs font-normal text-muted-foreground">{program.level}</span></th><td>{program.faculty ?? "غير معلنة"}</td><td>{program.language ?? "غير معلنة"}</td><td>{program.duration ?? "غير معلنة"}</td><td>{fee(program)}</td><td><div className="space-y-2">{inquiry(program)}{verification(program)}</div></td></tr>)}</tbody></table></div>
        <BalancedCardGrid columns={{ md: 2 }} gap={4} className="xl:hidden" data-program-cards>{visible.map((program) => <article key={program.id} className="flex min-w-0 flex-col rounded-xl border bg-[#FAFBFD] p-4"><h3 className="text-lg font-bold leading-7 text-primary">{program.name}</h3>{program.nameEn && program.nameEn !== program.name ? <p dir="ltr" className="mt-1 text-right text-xs leading-6 text-muted-foreground">{program.nameEn}</p> : null}{program.academicMajor && program.academicMajor !== program.name ? <p className="mt-1 text-xs leading-6 text-muted-foreground">{program.academicMajor}</p> : null}<p className="mt-1 text-sm text-[#947335]">{program.level}</p><dl className="mb-4 mt-3 space-y-2 text-sm leading-7 text-muted-foreground">{[["الكلية", program.faculty], ["لغة الدراسة", program.language], ["مدة الدراسة", program.duration], ["الرسوم الدراسية", fee(program)]].filter(([, value]) => value).map(([label, value]) => <div key={label} className="flex flex-wrap justify-between gap-x-3"><dt>{label}</dt><dd className="text-primary [overflow-wrap:anywhere]">{value}</dd></div>)}</dl><div className="mt-auto space-y-2">{inquiry(program)}{verification(program)}</div></article>)}</BalancedCardGrid>
      </>}
    </>}
  </>;
}
