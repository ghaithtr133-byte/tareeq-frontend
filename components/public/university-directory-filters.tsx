"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { UniversityFilterScrollArea } from "@/components/public/university-filter-scroll-area";
import { ErrorState } from "@/components/ui/content-state";
import { FeaturedOnlySwitch } from "@/components/public/featured-only-switch";
import { directoryFilterLabel } from "@/lib/university-directory-data";

type Option = readonly [string, string, number?];
type FilterValues = Record<string, string>;
type FilterGroup = { key: string; label: string; options: readonly Option[]; unavailable?: string };
const inputClass =
  "min-h-12 w-full rounded-lg border border-[#DCE4EC] bg-[#FCFDFE] px-3 text-sm text-[#082B50] transition-colors placeholder:text-[#8393A5] hover:border-[#BAC8D5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C8A253]";

function optionLabel(label: string, count?: number) {
  return typeof count === "number" ? `${label} (${count})` : label;
}

export function UniversityDirectoryFilters({
  values,
  groups,
  filterError = false,
}: {
  values: FilterValues;
  groups: FilterGroup[];
  filterError?: boolean;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [draft, setDraft] = useState(values);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const signature = JSON.stringify(values);
  const [previousSignature, setPreviousSignature] = useState(signature);

  if (signature !== previousSignature) {
    setPreviousSignature(signature);
    setDraft(values);
  }
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
  }, [signature]);

  function navigate(next: FilterValues) {
    if (timer.current) clearTimeout(timer.current);
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(next))
      if (value.trim() && !(key === "sort" && value === "newest"))
        query.set(key, value.trim());
    router.push(query.size ? `/universities?${query}` : "/universities", {
      scroll: false,
    });
  }

  function change(key: string, value: string) {
    const next = { ...draft, [key]: value };
    setDraft(next);
    if (timer.current) clearTimeout(timer.current);
    if (key === "search") timer.current = setTimeout(() => navigate(next), 450);
    else navigate(next);
  }

  const active = Object.entries(values).filter(
    ([key, value]) => key !== "sort" && value,
  );
  function fields(prefix: string) {
    return (
      <div className="space-y-5">
        {filterError ? <ErrorState title="تعذر تحميل بعض الفلاتر" description="الجامعات المتاحة ما زالت ظاهرة. أعد المحاولة لتحميل الخيارات." onRetry={() => router.refresh()} /> : null}
        <div>
          <label
            htmlFor={`${prefix}-search`}
            className="mb-2 block text-sm font-bold text-[#082B50]"
          >
            البحث بكلمة مفتاحية
          </label>
          <input
            id={`${prefix}-search`}
            type="search"
            value={draft.search ?? ""}
            onChange={(event) => change("search", event.target.value)}
            placeholder="ابحث عن جامعة"
            className={inputClass}
          />
        </div>
        <FeaturedOnlySwitch
          id={`${prefix}-featured`}
          label="الجامعات المميزة فقط"
          checked={draft.featured === "true"}
          onCheckedChange={(featured) =>
            change("featured", featured ? "true" : "")
          }
          className="w-full justify-between"
        />
        {groups.map((group) => (
          <div key={group.key}>
            <label
              htmlFor={`${prefix}-${group.key}`}
              className="mb-2 block text-sm font-bold text-[#082B50]"
            >
              {group.label}
            </label>
            <select
              id={`${prefix}-${group.key}`}
              value={draft[group.key] ?? ""}
              disabled={!!group.unavailable}
              aria-describedby={group.unavailable ? `${prefix}-${group.key}-state` : undefined}
              onChange={(event) => change(group.key, event.target.value)}
              className={inputClass}
            >
              <option value="">{group.unavailable ? "الخيارات غير متاحة حالياً" : "الكل"}</option>
              {draft[group.key] && !group.options.some(([value]) => value === draft[group.key]) ? <option value={draft[group.key]}>{directoryFilterLabel(group.key, draft[group.key])}</option> : null}
              {group.options.map(([value, label, count]) => (
                <option key={value} value={value}>
                  {optionLabel(label, count)}
                </option>
              ))}
            </select>
            {group.unavailable ? <p id={`${prefix}-${group.key}-state`} className="mt-1 text-xs leading-6 text-[#607185]">{group.unavailable}</p> : null}
          </div>
        ))}
        <button
          type="button"
          onClick={() => {
            setDraft({ sort: draft.sort ?? "newest" });
            navigate({ sort: draft.sort ?? "newest" });
          }}
          className="min-h-11 w-full rounded-lg border border-[#DCE4EC] text-sm font-bold text-[#082B50] hover:bg-[#F1F5F9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8A253]"
        >
          مسح الفلاتر
        </button>
      </div>
    );
  }
  return (
    <UniversityFilterScrollArea
      className="self-start lg:sticky lg:top-24"
      contentClassName="space-y-4 lg:pb-1"
      hideScrollbar
      fitViewport
    >
      <aside
        className="hidden self-start rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-[0_12px_35px_-30px_rgba(8,43,80,0.4)] lg:block"
        aria-label="تصفية الجامعات"
      >
        <h2 className="flex items-center gap-2 text-lg font-bold text-[#A47B2D]">
          <Search className="size-5" aria-hidden="true" /> ابحث عن جامعتك
        </h2>
        <p className="mb-6 mt-2 text-sm leading-7 text-[#52647A]">
          اختر المعايير المناسبة لاستكشاف الجامعات المنشورة.
        </p>
        {fields("desktop")}
      </aside>
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => {
            dialog.current?.showModal();
            setMobileFiltersOpen(true);
          }}
          className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-[#C8A253] bg-white px-4 text-sm font-bold text-[#082B50] shadow-[0_8px_18px_-14px_rgba(8,43,80,0.65)] transition-[background-color,box-shadow] duration-200 hover:bg-[#FFFDF7] hover:shadow-[0_10px_22px_-14px_rgba(8,43,80,0.75)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8A253] motion-reduce:transition-none"
        >
          <SlidersHorizontal className="size-4" aria-hidden="true" /> تصفية
          النتائج {active.length ? `(${active.length})` : ""}<ChevronDown className={`size-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${mobileFiltersOpen ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="university-filter-dialog-title"
        onClose={() => setMobileFiltersOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        className="fixed inset-y-0 right-0 m-0 h-dvh max-h-none w-[min(24rem,100vw)] max-w-none overflow-hidden bg-white text-right shadow-[-18px_0_42px_-16px_rgba(8,43,80,0.7)] backdrop:bg-[#041F3C]/60"
        dir="rtl"
      >
        <UniversityFilterScrollArea className="h-full" contentClassName="p-6">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h2
              id="university-filter-dialog-title"
              className="text-xl font-bold text-[#082B50]"
            >
              تصفية النتائج
            </h2>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label="إغلاق التصفية"
              className="grid size-10 place-items-center rounded-lg border border-[#DCE4EC] bg-[#F8FAFC] text-[#082B50] transition-colors hover:bg-[#EEF4F8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C8A253]"
            >
              <X className="size-5" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          {fields("mobile")}
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="mt-5 min-h-12 w-full rounded-lg bg-[#C8A253] text-sm font-bold text-[#082B50]"
          >
            عرض النتائج
          </button>
        </UniversityFilterScrollArea>
      </dialog>
      <div
        className="flex flex-wrap items-center gap-2"
        aria-label="الفلاتر النشطة"
      >
        {active.map(([key, value]) => {
          const selectedOption = groups
            .find((group) => group.key === key)
            ?.options.find(([option]) => option === value);
          const label =
            key === "featured"
              ? value === "true"
                ? "جامعات مميزة"
                : "جامعات غير مميزة"
              : (selectedOption ? optionLabel(selectedOption[1], selectedOption[2]) : directoryFilterLabel(key, value));
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                const next = { ...draft, [key]: "" };
                setDraft(next);
                navigate(next);
              }}
              className="inline-flex min-h-9 items-center gap-2 rounded-full bg-[#F1F5F9] px-3 text-xs font-bold text-[#082B50] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8A253]"
              aria-label={`إزالة فلتر ${label}`}
            >
              {label}
              <X className="size-3" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </UniversityFilterScrollArea>
  );
}

export function UniversitySort({
  value,
  values,
}: {
  value: string;
  values: FilterValues;
}) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm font-bold text-[#52647A]">
      الترتيب{" "}
      <select
        value={value}
        onChange={(event) => {
          const query = new URLSearchParams();
          for (const [key, item] of Object.entries({
            ...values,
            sort: event.target.value,
          }))
            if (item && !(key === "sort" && item === "newest"))
              query.set(key, item);
          router.push(query.size ? `/universities?${query}` : "/universities", {
            scroll: false,
          });
        }}
        className={inputClass}
      >
        <option value="newest">الأحدث</option>
        <option value="name">الاسم (أ–ي)</option>
      </select>
    </label>
  );
}
