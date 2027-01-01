"use client";

import { createContext, useContext, useId, useRef, useState, type ReactNode } from "react";
import { ContactInquiryForm } from "@/components/public/contact-inquiry-form";
import { RequestDialog } from "@/components/public/request-dialog";
import { hasInquiryTitle, inquiryMessage, type GeneralInquiryTopic } from "@/lib/whatsapp";

const InquiryContext = createContext<{ id: string; open: (topic: GeneralInquiryTopic, button: HTMLButtonElement) => void } | null>(null);

export function InquiryProvider({ demo, children }: { demo: boolean; children: ReactNode }) {
  const id = useId();
  const [topic, setTopic] = useState<GeneralInquiryTopic | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return <InquiryContext.Provider value={{ id, open(next, button) { trigger.current = button; setTopic(next); } }}>
    {children}
    {topic && <RequestDialog id={id} title="استفسر من فريق طريق" topic={topic} onDismiss={() => {
      setTopic(null);
      trigger.current?.focus({ preventScroll: true });
    }} renderForm={(back) => <ContactInquiryForm demo={demo} onBack={back} initialMessage={inquiryMessage(topic)}
      initialSubject={topic.kind === "service" ? "استفسار عن الخدمات" : topic.kind === "country" ? "استفسار عن الوجهات الدراسية" : "استفسار عن القبول الجامعي"} />} />}
  </InquiryContext.Provider>;
}

export function InquiryButton({ topic, className, children }: { topic: GeneralInquiryTopic; className: string; children: ReactNode }) {
  const context = useContext(InquiryContext);
  return <button type="button" disabled={!hasInquiryTitle(topic)} aria-haspopup="dialog" aria-controls={context?.id} className={className}
    onClick={(event) => context?.open(topic, event.currentTarget)}>{children}</button>;
}
