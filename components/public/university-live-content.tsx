"use client";

import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { usePathname, useSearchParams } from "next/navigation";
import { loadUniversityPrograms, loadUniversityAdmissions, loadUniversityGallery, loadUniversityFaqs } from "@/lib/api-client/university-detail-actions";
import { UniversityPrograms } from "@/components/public/university-programs";
import { UniversityDirectoryImage } from "@/components/public/university-directory-image";
import { FaqAccordion } from "@/components/public/faq-accordion";
import { EmptyState, ErrorState } from "@/components/ui/content-state";
import { SkeletonResults } from "@/components/public/content-skeletons";
import { BalancedCardGrid } from "@/components/ui/balanced-card-grid";
import type { ProgramFilters } from "@/lib/university-details";
import { programQuery, detailUnavailable, type LiveDetailSections, type DetailResult } from "@/lib/university-detail-live";
import { directoryLanguages, directoryStudyLevels } from "@/lib/university-directory-data";

async function unwrap<T>(request: Promise<DetailResult<T>>) { const result = await request; if (!result.ok) throw Error("Content unavailable"); return result.data; }
const control = "min-h-11 rounded-lg border border-accent px-5 text-sm font-bold text-primary hover:bg-accent/10 focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-60";
const programKeys = { search: "programSearch", level: "programLevel", language: "programLanguage", faculty: "programFaculty", academicMajorId: "programMajor", page: "programPage" } as const;

function programFiltersFromUrl(search: URLSearchParams): ProgramFilters {
  const text = (key: string) => {
    const value = search.get(key)?.trim() ?? "";
    return value.length <= 200 ? value : "";
  };
  const level = text(programKeys.level);
  const language = text(programKeys.language);
  return { search: text(programKeys.search), faculty: text(programKeys.faculty), academicMajorId: text(programKeys.academicMajorId), level: Object.hasOwn(directoryStudyLevels, level) ? level : "", language: Object.hasOwn(directoryLanguages, language) ? language : "" };
}
function programPageFromUrl(search: URLSearchParams) {
  const page = Number(search.get(programKeys.page));
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}
export function LiveUniversityPrograms({ slug, name, initial }: { slug: string; name: string; initial: LiveDetailSections["programs"] }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const filters = useMemo(() => programFiltersFromUrl(searchParams), [searchParams]);
  const [applied, setApplied] = useState(filters);
  const page = useMemo(() => programPageFromUrl(searchParams), [searchParams]);
  function writeUrl(nextFilters: ProgramFilters, nextPage: number) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of [[programKeys.search, nextFilters.search], [programKeys.level, nextFilters.level], [programKeys.language, nextFilters.language], [programKeys.faculty, nextFilters.faculty], [programKeys.academicMajorId, nextFilters.academicMajorId]] as const) {
      if (value) next.set(key, value); else next.delete(key);
    }
    if (nextPage > 1) next.set(programKeys.page, String(nextPage)); else next.delete(programKeys.page);
    const query = next.toString();
    if (query !== searchParams.toString()) window.history.pushState(null, "", query ? `${pathname}?${query}` : pathname);
  }
  function updateFilters(next: ProgramFilters) {
    writeUrl(next, 1);
  }
  function updatePage(nextPage: number) {
    writeUrl(filters, nextPage);
  }
  useEffect(() => {
    const timer = setTimeout(() => { setApplied(filters); }, 300);
    return () => clearTimeout(timer);
  }, [filters]);
  const waiting = filters !== applied;
  const params = programQuery({ search: applied.search, studyLevel: applied.level, language: applied.language, faculty: applied.faculty, academicMajorId: applied.academicMajorId }, page);
  const original = page === 1 && !Object.values(applied).some(Boolean);
  const query = useQuery({
    queryKey: ["university-detail-programs", slug, params], gcTime: 0, staleTime: 60_000,
    queryFn: () => unwrap(loadUniversityPrograms(slug, { search: applied.search, studyLevel: applied.level, language: applied.language, faculty: applied.faculty, academicMajorId: applied.academicMajorId }, page)),
    initialData: original && initial.ok ? initial.data : undefined,
    enabled: !waiting && (!original || initial.ok),
  });
  const data = waiting ? undefined : query.data;
  return <>
    <UniversityPrograms programs={data?.items ?? []} university={name} demo={false} server={{ slug, filters, onFilters: updateFilters, total: data?.pagination.total ?? 0, pending: waiting || query.isFetching || (!query.data && query.isPending), failed: !waiting && (query.isError || (original && !initial.ok && !query.data)) }} />
    {waiting ? <p role="status" className="mt-3 text-sm text-muted-foreground">جارٍ تحديث البحث…</p> : query.isFetching && !query.data ? <SkeletonResults kind="university" count={2} label="جارٍ تحميل التخصصات…" /> : null}
    {!waiting && (query.isError || (original && !initial.ok && !query.data && !query.isFetching)) ? <ErrorState className="mt-4" title="تعذّر تحميل التخصصات" description="يرجى المحاولة مجدداً؛ تعذّر الطلب لا يعني عدم وجود تخصصات." onRetry={() => { void query.refetch(); }} retrying={query.isFetching} /> : null}
    {data && data.pagination.totalPages > 1 ? <nav aria-label="صفحات تخصصات الجامعة" className="mt-5 flex flex-wrap items-center justify-center gap-3"><button type="button" className={control} disabled={page === 1 || query.isFetching} onClick={() => updatePage(page - 1)}>السابق</button><span role="status">{page} / {data.pagination.totalPages}</span><button type="button" className={control} disabled={page >= data.pagination.totalPages || query.isFetching} onClick={() => updatePage(page + 1)}>التالي</button></nav> : null}
  </>;
}

function sourceAndVerification(sourceUrl: string | null, verifiedAt: string | null) {
  if (!sourceUrl && !verifiedAt) return null;
  const verified = verifiedAt ? `تم التحقق: ${new Intl.DateTimeFormat("ar", { dateStyle: "medium" }).format(new Date(verifiedAt))}` : null;
  return <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs leading-6 text-muted-foreground">{sourceUrl ? <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="rounded font-bold text-primary underline underline-offset-4 hover:text-accent focus-visible:outline-2 focus-visible:outline-accent">المصدر الرسمي</a> : null}{verified ? <span>{verified}</span> : null}</div>;
}

export function LiveUniversityAdmissions({ slug, initial }: { slug: string; initial: LiveDetailSections["admissions"] }) {
  const query = useQuery({ queryKey: ["university-detail-admissions", slug], gcTime: 0, staleTime: 60_000, enabled: initial.ok, initialData: initial.ok ? initial.data : undefined, queryFn: () => unwrap(loadUniversityAdmissions(slug)) });
  return <>
    {query.isFetching && !query.data ? <SkeletonResults kind="university" count={2} label="جارٍ تحميل شروط القبول…" /> : null}
    {query.isError || (!initial.ok && !query.data && !query.isFetching) ? <ErrorState className="mt-4" title="تعذّر تحميل شروط القبول" description="يرجى إعادة المحاولة لتحميل المتطلبات المنشورة لهذه الجامعة." onRetry={() => { void query.refetch(); }} retrying={query.isFetching} /> : null}
    {query.data?.length ? <ul className="mt-4 space-y-3">{query.data.map((item) => <li key={item.id} className="rounded-xl border bg-muted/30 p-4 text-sm leading-8 text-muted-foreground"><h3 className="font-bold text-primary">{item.label}</h3><p className="whitespace-pre-line">{item.content}</p>{sourceAndVerification(item.officialSourceUrl, item.verifiedAt)}</li>)}</ul> : query.data ? <EmptyState className="mt-4" title="لا توجد شروط قبول منشورة حالياً" description="لم تُنشر متطلبات لهذه الجامعة بعد. راجع المصدر الرسمي أو استفسر عبر بطاقة التواصل." /> : null}
  </>;
}

export function LiveUniversityGallery({ slug, initial }: { slug: string; initial: LiveDetailSections["gallery"] }) {
  const query = useQuery({ queryKey: ["university-detail-gallery", slug], gcTime: 0, staleTime: 60_000, enabled: initial.ok, initialData: initial.ok ? initial.data : undefined, queryFn: () => unwrap(loadUniversityGallery(slug)) });
  return <>
    {query.isFetching && !query.data ? <SkeletonResults kind="university" count={2} label="جارٍ تحميل صور الجامعة…" /> : null}
    {query.isError || (!initial.ok && !query.data && !query.isFetching) ? <ErrorState className="mt-4" title="تعذّر تحميل صور الجامعة" description="يرجى إعادة المحاولة لتحميل الصور المنشورة." onRetry={() => { void query.refetch(); }} retrying={query.isFetching} /> : null}
    {query.data?.length ? <BalancedCardGrid columns={{ sm: 2 }} gap={4} className="mt-4">{query.data.map((item) => <figure key={item.id}><UniversityDirectoryImage src={item.src} alt={item.alt} unavailableLabel={detailUnavailable("صورة الجامعة")} className="aspect-video rounded-xl" sizes="(min-width: 640px) 50vw, 100vw" /></figure>)}</BalancedCardGrid> : query.data ? <EmptyState className="mt-4" title="لا توجد صور إضافية منشورة حالياً" description="لم تُضف صور إلى معرض هذه الجامعة بعد." /> : null}
  </>;
}

export function LiveUniversityFaqs({ slug, initial }: { slug: string; initial: LiveDetailSections["faqs"] }) {
  const query = useInfiniteQuery({ queryKey: ["university-detail-faqs", slug], initialPageParam: 1, gcTime: 0, staleTime: 60_000, enabled: initial.ok,
    initialData: initial.ok ? { pages: [initial.data], pageParams: [1] } : undefined,
    queryFn: ({ pageParam }) => unwrap(loadUniversityFaqs(slug, pageParam)),
    getNextPageParam: (last) => last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined,
  });
  const seen = new Set<string>();
  const items = query.data?.pages.flatMap((page) => page.items).filter((item) => { if (seen.has(item.id)) return false; seen.add(item.id); return true; }) ?? [];
  return <>
    {query.isFetching && !items.length ? <SkeletonResults kind="university" count={2} label="جارٍ تحميل الأسئلة…" /> : null}
    {items.length ? <FaqAccordion items={items} name={`university-faq-${slug}`} /> : query.data && !query.isError ? <EmptyState title="لا توجد أسئلة منشورة لهذه الجامعة حالياً" description="يمكنك الاستفسار عن الجامعة عبر بطاقة التواصل." /> : null}
    {query.isError || (!initial.ok && !query.data && !query.isFetching) ? <ErrorState className="mt-4" title="تعذّر تحميل أسئلة الجامعة" description="يرجى إعادة المحاولة؛ لا تُعرض أسئلة عامة بدلاً من أسئلة هذه الجامعة." onRetry={() => { void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch()); }} retrying={query.isFetching} /> : null}
    {query.hasNextPage ? <div className="mt-5 text-center"><button type="button" className={control} disabled={query.isFetching} onClick={() => { void query.fetchNextPage(); }}>{query.isFetching ? "جارٍ التحميل…" : "عرض المزيد من الأسئلة"}</button></div> : null}
  </>;
}
