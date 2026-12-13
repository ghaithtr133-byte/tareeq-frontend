"use client";

import { ChevronDown, LoaderCircle, Search, X } from "lucide-react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { loadUniversityProgramFilterOptions } from "@/lib/api-client/university-detail-actions";
import { normalizeProgramText } from "@/lib/university-details";
import type { DetailResult, UniversityProgramFacultyOption, UniversityProgramMajorOption, UniversityProgramFilterOptions } from "@/lib/university-detail-live";

type Option = { value: string; label: string; searchText: string };
type Kind = "faculty" | "major";
const control = "min-h-11 w-full min-w-0 rounded-lg border bg-white text-sm text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

async function unwrap(request: Promise<DetailResult<UniversityProgramFilterOptions>>) {
  const result = await request;
  if (!result.ok) throw Error("Program filter options unavailable");
  return result.data;
}

function useDebouncedValue(value: string, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function ProgramOptionCombobox({ label, allLabel, options, value, onChange, loading = false, failed = false, hasMore = false, onLoadMore, onRetry, onSearchChange, onOpenChange, empty = false, emptyMessage }: {
  label: string;
  allLabel: string;
  options: readonly Option[];
  value: string;
  onChange: (value: string) => void;
  loading?: boolean;
  failed?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
  onRetry?: () => void;
  onSearchChange?: (value: string) => void;
  onOpenChange?: (open: boolean) => void;
  empty?: boolean;
  emptyMessage?: string;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const selected = options.find((item) => item.value === value);
  const visible = useMemo(() => {
    const normalized = normalizeProgramText(query);
    return options.filter((item) => !normalized || normalizeProgramText(item.searchText).includes(normalized));
  }, [options, query]);
  const choices = [{ value: "", label: allLabel }, ...visible];
  function setIsOpen(next: boolean) {
    setOpen(next);
    onOpenChange?.(next);
    if (next) window.setTimeout(() => searchInput.current?.focus());
    if (!next) {
      setQuery("");
      onSearchChange?.("");
    }
  }
  function select(next: string) {
    onChange(next);
    setIsOpen(false);
    window.setTimeout(() => trigger.current?.focus());
  }
  function closeWhenOutside() {
    window.setTimeout(() => { if (!root.current?.contains(document.activeElement)) setIsOpen(false); });
  }
  return <div ref={root} className="relative min-w-0" onBlur={closeWhenOutside}>
    <label className="sr-only" htmlFor={id}>{label}</label>
    <button ref={trigger} id={id} type="button" aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-options`} onClick={() => { setActive(0); setIsOpen(!open); }} onKeyDown={(event) => {
      if (["ArrowDown", "Enter", " "].includes(event.key)) { event.preventDefault(); setActive(0); setIsOpen(true); }
      if (event.key === "Escape") { event.preventDefault(); setIsOpen(false); }
    }} className={`${control} flex items-center justify-between gap-3 px-3 text-start ${value ? "pl-11" : ""}`}>
      <span className={selected ? "truncate" : "truncate text-muted-foreground"}>{selected?.label ?? allLabel}</span>
      <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
    {value ? <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => select("")} className="absolute left-2 top-[0.375rem] z-10 grid size-8 place-items-center rounded text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-accent" aria-label={`مسح اختيار ${label}`}><X className="size-4" aria-hidden="true" /></button> : null}
    {open ? <div className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border bg-white p-1 shadow-lg">
      <div className="relative mb-1">
        <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input ref={searchInput} type="search" aria-label={`ابحث في ${label}`} value={query} onChange={(event) => { setQuery(event.target.value); onSearchChange?.(event.target.value); setActive(0); }} onKeyDown={(event) => {
          if (event.key === "ArrowDown") { event.preventDefault(); setActive((index) => Math.min(index + 1, choices.length - 1)); }
          if (event.key === "ArrowUp") { event.preventDefault(); setActive((index) => Math.max(index - 1, 0)); }
          if (event.key === "Escape") { event.preventDefault(); setIsOpen(false); window.setTimeout(() => trigger.current?.focus()); }
          if (event.key === "Enter" && choices[active]) { event.preventDefault(); select(choices[active].value); }
        }} placeholder={`ابحث في ${label}…`} className={`${control} h-10 min-h-10 px-3 pr-9`} />
      </div>
      <div id={`${id}-options`} role="listbox" aria-label={label}>
      {loading && !options.length ? <p role="status" className="px-3 py-3 text-sm text-muted-foreground"><LoaderCircle className="me-2 inline size-4 animate-spin" aria-hidden="true" />جارٍ تحميل الخيارات…</p> : null}
      {failed ? <div className="px-3 py-3 text-sm text-muted-foreground"><p>تعذّر تحميل الخيارات.</p>{onRetry ? <button type="button" onClick={onRetry} className="mt-2 rounded font-bold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-accent">إعادة المحاولة</button> : null}</div> : null}
      {!loading && !failed && choices.map((item, index) => <button key={item.value || "all"} id={`${id}-option-${index}`} role="option" aria-selected={item.value === value} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => select(item.value)} className={`flex min-h-10 w-full items-center rounded px-3 text-start text-sm ${index === active ? "bg-[#EEF3F8]" : "hover:bg-muted/70"} ${item.value === value ? "font-bold text-primary" : "text-[#52647A]"}`}>{item.label}</button>)}
      {!loading && !failed && !visible.length && query ? <p className="px-3 py-3 text-sm text-muted-foreground">لا توجد خيارات مطابقة.</p> : null}
      {!loading && !failed && empty ? <p className="px-3 py-3 text-sm text-muted-foreground">{emptyMessage ?? "لا توجد خيارات منشورة حالياً."}</p> : null}
      {hasMore && !failed ? <button type="button" disabled={loading} onMouseDown={(event) => event.preventDefault()} onClick={onLoadMore} className="mt-1 min-h-10 w-full rounded border-t px-3 text-sm font-bold text-primary hover:bg-muted disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-accent">{loading ? "جارٍ تحميل المزيد…" : "عرض المزيد"}</button> : null}
      </div>
    </div> : null}
  </div>;
}

function facultyOptions(items: readonly UniversityProgramFacultyOption[]): Option[] {
  return items.map((item) => ({ value: item.value, label: item.nameAr || item.nameEn || item.value, searchText: [item.nameAr, item.nameEn, item.value].filter(Boolean).join(" ") }));
}
function majorOptions(items: readonly UniversityProgramMajorOption[]): Option[] {
  return items.map((item) => ({ value: item.id, label: item.nameAr || item.nameEn || item.slug, searchText: [item.nameAr, item.nameEn, item.slug, item.category].filter(Boolean).join(" ") }));
}

export function LiveProgramOptionCombobox({ slug, kind, faculty, value, onChange }: { slug: string; kind: Kind; faculty?: string; value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const query = useInfiniteQuery({
    queryKey: ["university-program-filter-options", slug, kind, kind === "major" ? faculty ?? "" : "", debouncedSearch],
    initialPageParam: 1,
    enabled: open,
    queryFn: ({ pageParam }) => unwrap(loadUniversityProgramFilterOptions(slug, { search: debouncedSearch, ...(kind === "major" && faculty ? { faculty } : {}) }, pageParam)),
    getNextPageParam: (last) => {
      const pagination = kind === "faculty" ? last.faculties.pagination : last.majors.pagination;
      return pagination.page < pagination.totalPages ? pagination.page + 1 : undefined;
    },
    staleTime: 60_000,
    gcTime: 0,
  });
  const options = useMemo(() => {
    const seen = new Set<string>();
    const mapped = kind === "faculty" ? facultyOptions(query.data?.pages.flatMap((page) => page.faculties.items) ?? []) : majorOptions(query.data?.pages.flatMap((page) => page.majors.items) ?? []);
    return mapped.filter((item) => !seen.has(item.value) && Boolean(seen.add(item.value)));
  }, [kind, query.data]);
  return <ProgramOptionCombobox label={kind === "faculty" ? "الكلية" : "التخصص"} allLabel={kind === "faculty" ? "جميع الكليات" : "جميع التخصصات"} options={options} value={value} onChange={onChange} loading={query.isFetching} failed={query.isError} empty={query.isSuccess && !options.length} emptyMessage={kind === "faculty" ? "لا توجد كليات منشورة لهذه الجامعة حالياً." : "لا توجد تخصصات منشورة لهذه الجامعة حالياً."} hasMore={Boolean(query.hasNextPage)} onLoadMore={() => { void query.fetchNextPage(); }} onRetry={() => { void query.refetch(); }} onSearchChange={setSearch} onOpenChange={setOpen} />;
}
