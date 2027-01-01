"use client";

import { FileText, X } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { WhatsappIcon } from "@/components/ui/whatsapp-icon";
import { inquiryWhatsappUrl, type InquiryTopic } from "@/lib/whatsapp";

const optionClass = "flex min-h-16 w-full items-center gap-3 rounded-xl border border-[#D8C69E] bg-white px-4 py-3 text-start text-primary hover:bg-[#FBF6EC] focus-visible:outline-2 focus-visible:outline-accent";

export function RequestDialog({ id, topic, title, onDismiss, renderForm }: {
  id: string;
  topic: InquiryTopic;
  title: string;
  onDismiss: () => void;
  renderForm: (back: () => void) => ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [step, setStep] = useState<"choice" | "form" | "back">("choice");
  const whatsapp = inquiryWhatsappUrl(topic);

  useLayoutEffect(() => {
    dialog.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, []);
  useLayoutEffect(() => {
    const selector = step === "form" ? '[name="fullName"]' : "[data-contact-option]:not(:disabled)";
    dialog.current?.querySelector<HTMLElement>(selector)?.focus();
  }, [step]);

  return <dialog ref={dialog} id={id} dir="rtl" aria-labelledby={heading}
    className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-white text-foreground shadow-2xl backdrop:bg-[#061D36]/65 open:flex"
    onClose={onDismiss} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
    <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-5 py-4">
      <div><h2 id={heading} className="text-xl font-bold leading-8 text-primary">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{topic.title}</p></div>
      <button type="button" aria-label="إغلاق" onClick={() => dialog.current?.close()} className="grid size-11 shrink-0 place-items-center rounded-lg border hover:bg-secondary"><X className="size-5" aria-hidden="true" /></button>
    </div>
    <div className="min-h-0 overflow-y-auto overscroll-contain px-5 py-4 sm:px-7">
      {step !== "form" && <div className="grid gap-3">
        {whatsapp ? <a data-contact-option href={whatsapp} target="_blank" rel="noopener noreferrer" className={optionClass}>
          <WhatsappIcon className="size-6 shrink-0 text-[#926D28]" />
          <span><strong className="block">تواصل مباشر عبر واتساب</strong><span className="text-sm">تواصل معنا مباشرة للاستفسار عن هذا الموضوع.</span><span className="sr-only"> (يفتح في نافذة جديدة)</span></span>
        </a> : <p className="rounded-xl border p-4 text-sm">التواصل عبر واتساب غير متاح حالياً.</p>}
        <button data-contact-option type="button" className={optionClass} onClick={() => setStep("form")}>
          <FileText className="size-6 shrink-0 text-[#926D28]" aria-hidden="true" />
          <span><strong className="block">إرسال طلب عبر النموذج</strong><span className="text-sm">املأ النموذج وسنتمكن من مراجعة استفسارك.</span></span>
        </button>
      </div>}
      {step !== "choice" && <div hidden={step !== "form"}>{renderForm(() => setStep("back"))}</div>}
    </div>
  </dialog>;
}

export function RequestBackButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  return <button type="button" onClick={onClick} disabled={disabled} className="mb-2 min-h-11 rounded px-2 text-sm font-bold text-primary underline underline-offset-4 focus-visible:outline-accent disabled:opacity-60">العودة إلى خيارات التواصل</button>;
}
