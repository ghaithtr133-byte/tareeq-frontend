import type { Scholarship } from "@/lib/api-client/public-content";

export type AssistanceScholarship = Pick<Scholarship, "id" | "titleAr" | "status" | "applicationStatus" | "effectiveApplicationStatus">;
export type AssistanceValues = { fullName: string; email: string; phone: string; message: string; privacyAccepted: boolean; website: string };
export type AssistanceErrors = Partial<Record<keyof AssistanceValues, string>>;
export type ScholarshipAssistancePayload = Omit<AssistanceValues, "phone" | "privacyAccepted"> & {
  applicationType: "SCHOLARSHIP_ASSISTANCE";
  scholarshipId: string;
  phone: string | null;
  privacyAccepted: true;
};

export function canRequestScholarshipAssistance(scholarship: AssistanceScholarship) {
  return scholarship.status === "PUBLISHED" && (scholarship.effectiveApplicationStatus ?? scholarship.applicationStatus) === "OPEN";
}

export function validateAssistance(values: AssistanceValues): AssistanceErrors {
  const errors: AssistanceErrors = {};
  const fullName = values.fullName.trim();
  const email = values.email.trim();
  const phone = values.phone.trim();
  const message = values.message.trim();
  if (fullName.length < 2 || fullName.length > 150) errors.fullName = "يرجى إدخال الاسم الكامل بشكل صحيح.";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "يرجى إدخال بريد إلكتروني صحيح.";
  if (phone && !/^\+?[0-9][0-9 ()-]{5,23}[0-9]$/.test(phone)) errors.phone = "يرجى إدخال رقم هاتف صحيح.";
  if (message.length < 10 || message.length > 5000) errors.message = "يرجى كتابة رسالة تتراوح بين 10 و5000 حرف.";
  if (!values.privacyAccepted) errors.privacyAccepted = "يجب الموافقة على سياسة الخصوصية قبل إرسال الطلب.";
  return errors;
}

export function scholarshipAssistancePayload(scholarship: AssistanceScholarship, values: AssistanceValues): ScholarshipAssistancePayload {
  if (!canRequestScholarshipAssistance(scholarship) || !scholarship.id || values.website || Object.keys(validateAssistance(values)).length) {
    throw new Error("Scholarship assistance is unavailable or the form is invalid.");
  }
  return {
    applicationType: "SCHOLARSHIP_ASSISTANCE", scholarshipId: scholarship.id,
    fullName: values.fullName.trim(), email: values.email.trim(), phone: values.phone.trim() || null,
    message: values.message.trim(), privacyAccepted: true, website: "",
  };
}

type AssistanceApiError = { status: number; code: string | null; fields: Record<string, unknown> };

/** The shared Axios interceptor preserves the Backend response in the error cause. */
function assistanceApiError(error: unknown): AssistanceApiError {
  const object = (value: unknown): Record<string, unknown> => value !== null && typeof value === "object" ? value as Record<string, unknown> : {};
  const outer = object(error);
  const transport = object(outer.cause ?? error);
  const data = object(object(transport.response).data);
  const apiError = object(data.error);
  const status = typeof outer.status === "number" ? outer.status : typeof object(transport.response).status === "number" ? object(transport.response).status as number : 0;
  return { status, code: typeof apiError.code === "string" ? apiError.code : null, fields: object(object(apiError.details).fields) };
}

export function assistanceFieldErrors(error: unknown): AssistanceErrors {
  const { fields } = assistanceApiError(error);
  const result: AssistanceErrors = {};
  const messages: Record<keyof AssistanceErrors, string> = {
    fullName: "يرجى إدخال الاسم الكامل بشكل صحيح.",
    email: "يرجى إدخال بريد إلكتروني صحيح.",
    phone: "يرجى إدخال رقم هاتف صحيح.",
    message: "يرجى كتابة رسالة تتراوح بين 10 و5000 حرف.",
    privacyAccepted: "يجب الموافقة على سياسة الخصوصية قبل إرسال الطلب.",
    website: "تعذّر إرسال الطلب. يرجى المحاولة لاحقاً.",
  };
  for (const key of ["fullName", "email", "phone", "message", "privacyAccepted"] as const) if (fields[key] !== undefined) result[key] = messages[key];
  return result;
}

export function assistanceSubmissionMessage(error: unknown, hasFieldErrors: boolean): string {
  if (hasFieldErrors) return "يرجى تصحيح الحقول الموضّحة ثم إعادة الإرسال.";
  const { status, code } = assistanceApiError(error);
  if (code === "DUPLICATE_APPLICATION") return "تم إرسال طلب سابق لهذه المنحة.";
  if (status === 0) return "تعذّر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مجدداً.";
  if (status === 413) return "محتوى الطلب طويل جداً. يرجى تقصير الرسالة ثم المحاولة مجدداً.";
  if (status === 429) return "تم إرسال عدد كبير من الطلبات. يرجى المحاولة لاحقاً.";
  if (status >= 500) return "حدث خطأ أثناء معالجة الطلب. يرجى المحاولة لاحقاً.";
  return "تعذّر حفظ الطلب. لم يتم تأكيد استلام طلبك. حاول مجدداً.";
}

export function scholarshipOfficialLink(officialSourceUrl: string | null, demoApplicationUrl?: string) {
  const safeUrl = (value?: string | null) => {
    try {
      const url = new URL(value ?? "");
      return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
    } catch { return null; }
  };
  const application = safeUrl(demoApplicationUrl);
  if (application) return { href: application, label: "التقديم الرسمي" };
  const source = safeUrl(officialSourceUrl);
  return source ? { href: source, label: "المصدر الرسمي للمنحة" } : null;
}
