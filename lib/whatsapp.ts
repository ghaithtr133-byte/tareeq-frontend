const approvedWhatsappNumber = "963992277142";

/** The public business contact channel; callers may add a contextual prompt. */
export function createWhatsappUrl(message?: string) {
  const baseUrl = `https://wa.me/${approvedWhatsappNumber}`;
  return message ? `${baseUrl}?text=${encodeURIComponent(message)}` : baseUrl;
}

export type GeneralInquiryTopic =
  | { kind: "university" | "country" | "service"; title: string }
  | { kind: "program"; title: string; university: string };

export type InquiryTopic = GeneralInquiryTopic | { kind: "scholarship"; title: string };

export function inquiryMessage(topic: InquiryTopic) {
  const title = `«${topic.title.trim()}»`;
  switch (topic.kind) {
    case "scholarship": return `مرحباً، أود الاستفسار عن تفاصيل منحة ${title}.`;
    case "university": return `مرحباً، أود الاستفسار عن الدراسة في ${title}.`;
    case "country": return `مرحباً، أود الاستفسار عن خيارات الدراسة في ${title}.`;
    case "service": return `مرحباً، أود الاستفسار عن خدمة ${title}.`;
    case "program": return `مرحباً، أود الاستفسار عن تخصص ${title} في «${topic.university.trim()}».`;
  }
}

export function hasInquiryTitle(topic: InquiryTopic) {
  // Live detail adapters visibly mark missing labels in the existing design.
  const available = (value: string) => Boolean(value.trim()) && !value.trim().endsWith("(غير متوفر حالياً)");
  return available(topic.title) && (topic.kind !== "program" || available(topic.university));
}

/** Only an international business number and an item title may enter the draft link. */
export function inquiryWhatsappUrl(topic: InquiryTopic) {
  if (!/^[1-9]\d{6,14}$/.test(approvedWhatsappNumber) || !hasInquiryTitle(topic)) return undefined;
  return createWhatsappUrl(inquiryMessage(topic));
}
