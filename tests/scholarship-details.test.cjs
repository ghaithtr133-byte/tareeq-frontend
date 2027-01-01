/* eslint-disable @typescript-eslint/no-require-imports -- Compile the real TS sources with isolated Next.js boundaries. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");

function loader(overrides = {}) {
  const cache = new Map();
  function load(relative) {
    const filename = path.resolve(__dirname, "..", relative);
    if (cache.has(filename)) return cache.get(filename).exports;
    const instance = new Module(filename, module);
    cache.set(filename, instance);
    instance.filename = filename;
    instance.paths = Module._nodeModulePaths(path.dirname(filename));
    const requireOriginal = instance.require.bind(instance);
    instance.require = (name) => {
      if (name in overrides) return overrides[name];
      if (name === "server-only") return {};
      if (name.startsWith(".")) {
        const target = path.resolve(path.dirname(filename), name);
        for (const extension of [".tsx", ".ts"]) {
          if (fs.existsSync(`${target}${extension}`)) return load(path.relative(path.resolve(__dirname, ".."), `${target}${extension}`));
        }
      }
      if (name.startsWith("@/")) {
        const base = name.slice(2);
        return load(fs.existsSync(path.resolve(__dirname, "..", `${base}.tsx`)) ? `${base}.tsx` : `${base}.ts`);
      }
      return requireOriginal(name);
    };
    instance._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      fileName: filename,
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText, filename);
    return instance.exports;
  }
  return load;
}

const load = loader();
const helpers = load("lib/scholarship-assistance.ts");
const demo = load("lib/mocks/public-demo-content.ts");
const scholarship = { ...demo.publicDemoContent.scholarships[0], id: "c54dd018-ff73-4a80-b75a-2d4bec548193" };
const valid = { fullName: " طالب تجريبي ", email: " student@example.test ", phone: " ", message: " أحتاج مساعدة في قراءة المتطلبات. ", privacyAccepted: true, website: "" };

test("assistance uses the loaded id, approved payload, nullable phone, and trimmed fields", () => {
  const payload = helpers.scholarshipAssistancePayload(scholarship, valid);
  assert.deepEqual(payload, { applicationType: "SCHOLARSHIP_ASSISTANCE", scholarshipId: scholarship.id, fullName: "طالب تجريبي", email: "student@example.test", phone: null, message: "أحتاج مساعدة في قراءة المتطلبات.", privacyAccepted: true, website: "" });
  assert.notEqual(payload.scholarshipId, scholarship.slug);
  assert.equal(helpers.scholarshipAssistancePayload(scholarship, { ...valid, phone: "+123456789" }).phone, "+123456789");
});

test("required fields, documented lengths, phone format, privacy and honeypot are validated", () => {
  assert.deepEqual(Object.keys(helpers.validateAssistance({ ...valid, fullName: " ", email: "invalid", phone: "12", message: "قصير", privacyAccepted: false })), ["fullName", "email", "phone", "message", "privacyAccepted"]);
  assert.throws(() => helpers.scholarshipAssistancePayload(scholarship, { ...valid, website: "bot" }));
  assert.throws(() => helpers.scholarshipAssistancePayload(scholarship, { ...valid, privacyAccepted: false }));
});

test("effective closed and unpublished records never permit associated requests", () => {
  for (const record of [{ ...scholarship, effectiveApplicationStatus: "CLOSED" }, { ...scholarship, status: "DRAFT" }, { ...scholarship, status: "ARCHIVED" }]) {
    assert.equal(helpers.canRequestScholarshipAssistance(record), false);
    assert.throws(() => helpers.scholarshipAssistancePayload(record, valid));
  }
  assert.equal(helpers.canRequestScholarshipAssistance({ ...scholarship, effectiveApplicationStatus: undefined, applicationStatus: "CLOSED" }), false);
});

test("Demo submission is isolated and Live only accepts the documented 201 confirmation without credentials", async () => {
  const calls = [];
  let status = 201, data = { success: true, data: { message: "Submission received." } };
  let failure;
  const local = loader({ "@/lib/api-client/client": { browserApiClient: { post: async (...args) => { calls.push(args); if (failure) throw failure; return { status, data }; } } } });
  const { submitScholarshipAssistance } = local("lib/api-client/scholarship-assistance.ts");
  const payload = helpers.scholarshipAssistancePayload(scholarship, valid);
  await submitScholarshipAssistance(payload, true);
  assert.equal(calls.length, 0);
  await submitScholarshipAssistance(payload, false);
  assert.deepEqual(calls[0], ["/applications", payload, { withCredentials: false, timeout: 15000 }]);
  status = 200;
  await assert.rejects(submitScholarshipAssistance(payload, false), /not confirmed/);
  status = 201;
  data = { success: true, data: {} };
  await assert.rejects(submitScholarshipAssistance(payload, false), /not confirmed/);
  failure = new Error("offline");
  await assert.rejects(submitScholarshipAssistance(payload, false), /offline/);
  assert.equal(calls.length, 4);
});

test("Backend validation details receive Arabic field errors and other failures receive accurate form feedback", () => {
  const error = new Error("validation", { cause: { response: { status: 400, data: { error: { code: "VALIDATION_ERROR", details: { fields: { email: ["Invalid input"], message: "required", ignored: "unknown" } } } } } } });
  assert.deepEqual(helpers.assistanceFieldErrors(error), { email: "يرجى إدخال بريد إلكتروني صحيح.", message: "يرجى كتابة رسالة تتراوح بين 10 و5000 حرف." });
  assert.equal(helpers.assistanceSubmissionMessage(error, true), "يرجى تصحيح الحقول الموضّحة ثم إعادة الإرسال.");
  for (const [status, code, message] of [[0, null, "تعذّر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مجدداً."], [429, "SUBMISSION_RATE_LIMITED", "تم إرسال عدد كبير من الطلبات. يرجى المحاولة لاحقاً."], [503, null, "حدث خطأ أثناء معالجة الطلب. يرجى المحاولة لاحقاً."], [409, "DUPLICATE_APPLICATION", "تم إرسال طلب سابق لهذه المنحة."]]) {
    const failure = { status, cause: { response: { data: { error: { code, details: {} } } } } };
    assert.equal(helpers.assistanceSubmissionMessage(failure, false), message);
  }
  assert.deepEqual(helpers.assistanceFieldErrors(new Error("offline")), {});
});

function walk(node, predicate) {
  if (Array.isArray(node)) return node.flatMap((child) => walk(child, predicate));
  if (!node || typeof node !== "object") return [];
  return [...(predicate(node) ? [node] : []), ...walk(node.props?.children, predicate)];
}

// Exercise each component with its own hook slots, as it has when mounted in React.
function requestHarness() {
  let slots, index;
  const mutation = { isPending: false, isSuccess: false, async mutateAsync() {} };
  const local = loader({
    react: { ...React, useEffect() {}, useLayoutEffect() {}, useId: () => "request-title",
      useState(initial) {
        const i = index++;
        if (!(i in slots)) slots[i] = initial;
        const current = slots;
        return [current[i], next => { current[i] = next; }];
      },
      useRef(initial) { const i = index++; return slots[i] ??= { current: initial }; },
    },
    "@tanstack/react-query": { useMutation: () => mutation },
  });
  function mount(element) {
    const state = [];
    return () => { slots = state; index = 0; return element.type(element.props); };
  }
  return { local, mount, mutation };
}

test("scholarship triggers open choices, return from the form, dismiss and start fresh", (t) => {
  global.requestAnimationFrame = action => action();
  t.after(() => { delete global.requestAnimationFrame; });
  const { local, mount } = requestHarness();
  const { ScholarshipAssistance } = local("components/public/scholarship-assistance.tsx");
  const owner = mount(React.createElement(ScholarshipAssistance, { scholarship, demo: false }));
  const trigger = { isConnected: true, focus: t.mock.fn() };
  for (let opening = 0; opening < 2; opening++) {
    owner().props.value(trigger);
    const element = walk(owner(), node => !!node.props?.renderForm)[0];
    const dialog = mount(element);
    const choices = dialog();
    assert.equal(walk(choices, node => node.type === "form").length, 0);
    const href = walk(choices, node => node.type === "a")[0].props.href;
    assert.equal(new URL(href).searchParams.get("text"), `مرحباً، أود الاستفسار عن تفاصيل منحة «${scholarship.titleAr}».`);
    walk(choices, node => node.type === "button" && "data-contact-option" in node.props)[0].props.onClick();
    const formElement = walk(dialog(), node => !!node.props?.scholarship)[0];
    assert.ok(walk(mount(formElement)(), node => node.type === "form")[0]);
    formElement.props.back();
    const back = dialog();
    assert.ok(walk(back, node => node.type === "a").length);
    const native = { close: t.mock.fn() };
    back.props.ref.current = native;
    back.props.onClick({ target: {}, currentTarget: native });
    assert.equal(native.close.mock.callCount(), 0);
    back.props.onClick({ target: native, currentTarget: native });
    assert.equal(native.close.mock.callCount(), 1);
    back.props.onClose();
    assert.equal(walk(owner(), node => !!node.props?.renderForm).length, 0);
  }
  assert.equal(trigger.focus.mock.callCount(), 2);
});

test("the existing assistance form preserves failed entries, suppresses duplicate submits and shows confirmed success", async (t) => {
  const { local, mount, mutation } = requestHarness();
  global.requestAnimationFrame = action => action();
  t.after(() => { delete global.requestAnimationFrame; });
  const original = global.FormData;
  global.FormData = class { get(key) { return key === "privacyAccepted" ? "on" : valid[key]; } };
  t.after(() => { global.FormData = original; });
  const { ScholarshipAssistance } = local("components/public/scholarship-assistance.tsx");
  const owner = mount(React.createElement(ScholarshipAssistance, { scholarship, demo: false }));
  owner().props.value({});
  const element = walk(owner(), node => !!node.props?.renderForm)[0].props.renderForm(() => {});
  const form = mount(element);
  const event = { preventDefault() {}, currentTarget: { reset: t.mock.fn() } };
  const submit = () => walk(form(), node => node.type === "form")[0].props.onSubmit(event);
  mutation.mutateAsync = async () => { throw Error("offline"); };
  await submit();
  assert.equal(event.currentTarget.reset.mock.callCount(), 0);
  assert.ok(walk(form(), node => node.props?.role === "alert").length);
  let finish;
  mutation.mutateAsync = t.mock.fn(() => new Promise(resolve => { finish = resolve; }));
  const pending = submit();
  await submit();
  assert.equal(mutation.mutateAsync.mock.callCount(), 1);
  finish();
  await pending;
  mutation.isSuccess = true;
  assert.equal(walk(form(), node => node.type === "form").length, 0);
  assert.ok(renderToStaticMarkup(form()).includes("تم إرسال طلب المساعدة بنجاح!"));
});

test("general inquiry choices address the loaded item and reuse the matching editable form subject and message", () => {
  const { local, mount } = requestHarness();
  const { InquiryProvider } = local("components/public/contextual-inquiry.tsx");
  const { inquiryWhatsappUrl } = local("lib/whatsapp.ts");
  assert.equal(inquiryWhatsappUrl({ kind: "scholarship", title: "اسم المنحة (غير متوفر حالياً)" }), undefined);
  assert.equal(inquiryWhatsappUrl({ kind: "program", title: "تخصص", university: "" }), undefined);
  const title = "عنوان & اختبار؟";
  for (const [kind, phrase, subject] of [
    ["university", "الدراسة في", "استفسار عن القبول الجامعي"], ["country", "خيارات الدراسة في", "استفسار عن الوجهات الدراسية"],
    ["program", "تخصص", "استفسار عن القبول الجامعي"], ["service", "خدمة", "استفسار عن الخدمات"],
  ]) {
    const owner = mount(React.createElement(InquiryProvider, { demo: true }));
    owner().props.value.open({ kind, title, university: "جامعة أ" }, { focus() {} });
    const element = walk(owner(), node => !!node.props?.renderForm)[0];
    const href = walk(mount(element)(), node => node.type === "a")[0].props.href;
    const message = new URL(href).searchParams.get("text");
    assert.ok(message.includes(phrase + " «" + title + "»"));
    if (kind === "program") assert.ok(message.includes("جامعة أ"));
    const form = element.props.renderForm(() => {});
    assert.equal(form.type, local("components/public/contact-inquiry-form.tsx").ContactInquiryForm);
    assert.equal(form.props.initialSubject, subject);
    assert.equal(form.props.initialMessage, message);
    assert.equal(form.props.demo, true);
  }
});

test("official source is not mislabeled as application; unsafe and absent URLs are omitted", () => {
  // Non-routable URLs are test inputs only; no invented external destinations enter UI fixtures.
  assert.deepEqual(helpers.scholarshipOfficialLink("https://source.example.test/info"), { href: "https://source.example.test/info", label: "المصدر الرسمي للمنحة" });
  assert.deepEqual(helpers.scholarshipOfficialLink("https://source.example.test/info", "https://apply.example.test/form"), { href: "https://apply.example.test/form", label: "التقديم الرسمي" });
  assert.equal(helpers.scholarshipOfficialLink(null), null);
  assert.equal(helpers.scholarshipOfficialLink("javascript:alert(1)", "data:text/html,bad"), null);
  assert.equal(helpers.scholarshipOfficialLink("https://name:secret@example.test"), null);
});

const viewLoad = loader({
  "next/link": ({ href, children, ...props }) => React.createElement("a", { href, ...props }, children),
  "next/image": ({ src, alt, sizes, className, style }) => React.createElement("img", { src, alt, sizes, className, style }),
  "next/navigation": { useRouter: () => ({ refresh() {} }) },
});
const { ScholarshipDetails } = viewLoad("components/public/scholarship-details.tsx");
const { getDemoScholarshipDetails } = viewLoad("lib/mocks/scholarship-detail-fixtures.ts");
function render(record, isDemo, props = {}) {
  return renderToStaticMarkup(React.createElement(QueryClientProvider, { client: new QueryClient() }, React.createElement(ScholarshipDetails, { scholarship: record, demo: isDemo, ...props })));
}

test("Live Scholarship FAQ section is omitted only for a confirmed empty first page", () => {
  const empty = { ok: true, data: { items: [], pagination: { page: 1, limit: 5, total: 0, totalPages: 0 } } };
  const published = { ok: true, data: { items: [{ id: "faq-1", question: "سؤال منشور", answer: "إجابة منشورة", displayOrder: 1 }], pagination: { page: 1, limit: 5, total: 1, totalPages: 1 } } };
  assert.equal(render(scholarship, false, { liveFaq: empty }).includes("data-scholarship-faq"), false);
  assert.ok(render(scholarship, false, { liveFaq: published }).includes("data-scholarship-faq"));
  assert.ok(render(scholarship, false, { liveFaq: { ok: false } }).includes("data-scholarship-faq"));
});

test("open Demo keeps the sidebar and contextual assistance triggers without a duplicate closing CTA", () => {
  const html = render(scholarship, true, { extras: getDemoScholarshipDetails(scholarship.slug), media: { src: "/images/trust/library-globe.jpg", alt: "صورة توضيحية" } });
  assert.equal((html.match(/aria-controls="scholarship-assistance-dialog"/g) ?? []).length, 2);
  assert.equal((html.match(/<form /g) ?? []).length, 0);
  assert.equal((html.match(/<dialog /g) ?? []).length, 0);
  for (const text of ["نبذة عن المنحة", "شروط التقديم", "عرض تجريبي", "الموعد غير محدد", scholarship.titleAr]) assert.ok(html.includes(text), text);
  for (const text of ["مزايا المنحة", "خطوات التقديم", "متطلبات الأهلية", "الوثائق المطلوبة"]) assert.equal(html.includes(text), false, text);
  assert.ok(html.includes('/images/trust/library-globe.jpg'));
  assert.ok(html.indexOf('id="scholarship-primary-assistance"') < html.indexOf('id="scholarship-about"'));
  assert.ok(html.includes('id="scholarship-context-cta"'));
  assert.equal(html.includes('id="scholarship-closing-cta"'), false);
  assert.ok(html.includes('data-consultation-cta="contextual"'));
  for (const text of ["هل لديك استفسار حول شروط التقديم؟", "يساعدك فريق أكاديمية طريق في فهم متطلبات المنحة والإجابة عن استفساراتك.", ">اطلب المساعدة<"]) assert.ok(html.includes(text), text);
  assert.equal(html.includes("مو متأكد إذا كنت تستوفي شروط المنحة؟"), false);
  assert.equal(html.includes("تحتاج إلى استفسار سريع؟"), false, "General WhatsApp support remains global rather than competing with assistance");
});

test("the assistance dialog is a single native modal and is display-flex only while open", () => {
  const source = fs.readFileSync(path.resolve(__dirname, "../components/public/request-dialog.tsx"), "utf8");
  assert.ok(source.includes('backdrop:bg-[#061D36]/65 open:flex'));
  assert.equal(source.includes('className="m-auto flex max-h-[calc(100dvh-2rem)]'), false);
  assert.equal((source.match(/<dialog\b/g) ?? []).length, 1);
  assert.ok(source.includes('document.body.style.overflow = "hidden"'));
  assert.ok(source.includes('return () => { document.body.style.overflow = previous; };'));
});

test("Live ignores Demo extras/media, preserves paragraphs, and renders only verified data", () => {
  const html = render({ ...scholarship, descriptionAr: "وصف حقيقي\n\nفقرة أخرى", requirementsAr: "شروط منشورة\nوليست قائمة" }, false, { extras: getDemoScholarshipDetails(scholarship.slug), media: { src: "/demo-only.jpg", alt: "demo" } });
  assert.ok(html.includes("وصف حقيقي\n\nفقرة أخرى"));
  assert.ok(html.includes("شروط منشورة\nوليست قائمة"));
  for (const text of ["demo-only.jpg", "مثال توضيحي:", "مسار توضيحي خيالي"]) assert.equal(html.includes(text), false, text);
  for (const text of ["مزايا المنحة", "خطوات التقديم", "تغطية الرسوم الدراسية (غير متوفر حالياً)", "الوثائق المطلوبة (غير متوفر حالياً)", "خطوة التقديم الأولى (غير متوفر حالياً)"]) assert.equal(html.includes(text), false, text);
});

test("scholarship information remains only in the preserved summary after moving media into the hero", () => {
  const html = render(scholarship, false);
  const summary = html.match(/<aside aria-labelledby="scholarship-summary-title"[\s\S]*?<\/aside>/)?.[0];
  assert.ok(summary);
  assert.ok(summary.includes("ملخص المنحة"));
  for (const label of ["الدولة", "المرحلة الدراسية", "نوع التمويل", "الموعد النهائي", "حالة التقديم"]) assert.ok(summary.includes(label), label);
  assert.equal((html.match(/<dl\b/g) ?? []).length, 1);
  assert.equal((summary.match(/<dl\b/g) ?? []).length, 1);
  assert.ok(html.includes("data-scholarship-hero-media"));
  assert.equal(html.includes("data-scholarship-media"), false);
  assert.ok(summary.includes('id="scholarship-primary-assistance"'));
});

test("closed and missing-field fixtures retain details without assistance or fabricated organization", () => {
  const closed = render({ ...scholarship, effectiveApplicationStatus: "CLOSED", country: null, university: null, studyLevel: "", fundingType: "", verifiedDeadline: "not-a-date" }, true);
  assert.equal(closed.includes("<form"), false);
  assert.equal(closed.includes('aria-controls="scholarship-assistance-dialog"'), false);
  assert.ok(closed.includes("استشارة عامة"));
  assert.ok(closed.includes("التقديم مغلق"));
  assert.ok(closed.includes("الموعد غير محدد"));
  assert.equal(closed.includes("الجامعة / الجهة"), false);
  assert.ok(closed.includes('href="/contact"'));
  const closedWithApplication = render({ ...scholarship, effectiveApplicationStatus: "CLOSED" }, true, { extras: { ...getDemoScholarshipDetails(scholarship.slug), applicationUrl: "https://apply.example.test/form" } });
  assert.equal(closedWithApplication.includes("https://apply.example.test/form"), false);
});

test("valid official links render distinctly with secure external-link behavior", () => {
  const html = render({ ...scholarship, officialSourceUrl: "https://source.example.test/info" }, false);
  assert.ok(html.includes("المصدر الرسمي للمنحة"));
  assert.ok(html.includes('target="_blank" rel="noopener noreferrer"'));
  assert.equal(html.includes(">التقديم الرسمي<"), false);
  const application = render(scholarship, true, { extras: { ...getDemoScholarshipDetails(scholarship.slug), applicationUrl: "https://apply.example.test/form" } });
  assert.ok(application.includes("التقديم الرسمي"));
});

test("detail route loads the actual slug, preserves metadata, 404, and API-unavailable behavior", async () => {
  let failure;
  let requestedSlug;
  class ApiError extends Error { constructor(status) { super("API failure"); this.status = status; } }
  const routeLoad = loader({
    "@/lib/api-client/public-content": { getScholarship: async (slug) => { requestedSlug = slug; if (failure) throw failure; return scholarship; } },
    "@/lib/api-client/error": { ApiError },
    "next/navigation": { useRouter: () => ({ refresh() {} }), notFound: () => { throw new Error("NOT_FOUND"); } },
    "@/lib/public-content-mode": { isPublicDemoMode: () => false },
    "@/lib/seo": { createPageMetadata: (title, description, options) => ({ title, description, ...options }) },
    "@/components/public/page-components": { ContentSection: "section" },
    "@/components/public/public-content": { ApiUnavailable: "api-unavailable" },
  });
  const route = routeLoad("app/scholarships/[slug]/page.tsx");
  const params = { params: Promise.resolve({ slug: scholarship.slug }) };
  const page = await route.default(params);
  assert.equal(requestedSlug, scholarship.slug);
  assert.equal(page.props.scholarship.id, scholarship.id);
  assert.equal(page.props.demo, false);
  assert.equal((await route.generateMetadata(params)).pathname, `/scholarships/${scholarship.slug}`);
  failure = new ApiError(404);
  await assert.rejects(route.default(params), /NOT_FOUND/);
  failure = new ApiError(503);
  const unavailable = renderToStaticMarkup(await route.default(params));
  assert.ok(unavailable.includes("تعذّر تحميل معلومات المنحة"));
  assert.equal(unavailable.includes(scholarship.titleAr), false);
});

const detailHelpers = load("lib/scholarship-detail-live.ts");
const projected = { ...scholarship, status: undefined, country: undefined, university: undefined, universityId: null, countryId: null, slug: "real-scholarship", titleAr: "منحة منشورة", applicationStatus: "OPEN", effectiveApplicationStatus: "CLOSED", imageUrl: "https://media.example.test/scholarship.jpg", imageAltAr: "صورة المنحة الحقيقية" };

test("Live status is Backend-owned: future/missing/past dates never override effective or unknown application state", () => {
  for (const deadline of [null, "2000-01-01T00:00:00Z", "2099-01-01T00:00:00Z", "not-a-date"]) {
    const closed = detailHelpers.parseScholarshipDetail({ ...projected, verifiedDeadline: deadline }, projected.slug);
    const html = render(closed, false);
    assert.ok(html.includes("التقديم مغلق"));
    assert.equal(html.includes('id="scholarship-primary-assistance"'), false);
    assert.ok(html.includes("منحة منشورة"));
  }
  const open = detailHelpers.parseScholarshipDetail({ ...projected, effectiveApplicationStatus: "OPEN", verifiedDeadline: null }, projected.slug);
  assert.equal(helpers.canRequestScholarshipAssistance(open), true);
  const openHtml = render(open, false);
  assert.ok(openHtml.includes("التقديم مفتوح"));
  assert.ok(openHtml.includes('id="scholarship-primary-assistance"'));
  assert.equal(openHtml.includes("<form"), false);
  assert.ok(openHtml.includes("موعد التقديم (غير متوفر حالياً)"));
  const unknown = detailHelpers.parseScholarshipDetail({ ...projected, effectiveApplicationStatus: "invalid", applicationStatus: "OPEN" }, projected.slug);
  const unknownHtml = render(unknown, false);
  assert.ok(unknownHtml.includes("حالة التقديم (غير متوفر حالياً)"));
  assert.equal(unknownHtml.includes("التقديم مغلق"), false);
  assert.equal(unknownHtml.includes("التقديم مفتوح"), false);
  assert.equal(unknownHtml.includes('id="scholarship-primary-assistance"'), false);
  assert.ok(unknownHtml.includes('id="scholarship-context-cta"'));
  assert.ok(unknownHtml.includes("طلب المساعدة غير متاح حالياً"));
});

test("Detail source guard rejects Admin, unsafe and credential URLs; closed records retain safe informational sources", () => {
  for (const url of [null, "", "javascript:alert(1)", "data:text/plain,test", "https://user:secret@example.test", "https://admin.tareeq-academy.com/admin/scholarships/new", "https://example.test/%61dmin/new", "https://example.test/wp-admin", "http://localhost:3000/admin", "https://api.tareeq-academy.com/api/v1/admin"]) assert.equal(detailHelpers.scholarshipDetailSource(url), null, String(url));
  assert.equal(detailHelpers.scholarshipDetailSource("https://nawa.gov.pl/en/nawa/news/call-for-applications-banach-nawa-2026"), "https://nawa.gov.pl/en/nawa/news/call-for-applications-banach-nawa-2026");
  const testRecord = detailHelpers.parseScholarshipDetail({ ...projected, slug: "test", titleAr: "test", officialSourceUrl: "https://admin.tareeq-academy.com/admin/scholarships/new" }, "test");
  const html = render(testRecord, false);
  assert.ok(html.includes('id="scholarship-title"'));
  assert.ok(html.includes("test"));
  assert.equal(html.includes("المصدر الرسمي للمنحة"), false);
  assert.equal(html.includes('role="link" aria-disabled="true"'), false);
  assert.equal(html.includes("admin.tareeq-academy.com"), false);
  const source = render({ ...testRecord, officialSourceUrl: "https://nawa.gov.pl/en/nawa/news/call-for-applications-banach-nawa-2026" }, false);
  assert.ok(source.includes("المصدر الرسمي للمنحة"));
  assert.equal(source.includes(">التقديم الرسمي<"), false);
});

test("scholarship cover appears once in the hero and retains the graduated fallback when unavailable", () => {
  const src = "https://res.cloudinary.com/vdttymp3/image/upload/v1/scholarship.jpg";
  const withImage = render({ ...scholarship, imageUrl: src, imageAltAr: "صورة منحة منشورة" }, false);
  assert.ok(withImage.includes("data-scholarship-hero-media"));
  assert.ok(withImage.includes(src));
  assert.equal(withImage.includes("data-scholarship-media"), false);
  const withoutImage = render({ ...scholarship, imageUrl: null }, false);
  assert.ok(withoutImage.includes("صورة المنحة (غير متوفر حالياً)"));
});

test("Live detail media and partial content preserve only Admin summary and requirements without borrowing Demo content", () => {
  const data = detailHelpers.parseScholarshipDetail({ ...projected, descriptionAr: "وصف مالي من المصدر لا يحوّل إلى مزايا", requirementsAr: "المتطلبات الأصلية المنشورة", fundingType: "GOVERNMENT_FUNDED", studyLevel: "BACHELOR_MASTER_PHD" }, projected.slug);
  const html = render(data, false, { extras: getDemoScholarshipDetails(scholarship.slug), media: { src: "/not-for-live.jpg", alt: "Demo" } });
  for (const text of ["بكالوريوس، ماجستير، دكتوراه", "تمويل حكومي", "المتطلبات الأصلية المنشورة", "https://media.example.test/scholarship.jpg", 'alt="صورة المنحة الحقيقية"']) assert.ok(html.includes(text), text);
  for (const text of ["مزايا المنحة", "خطوات التقديم", "تغطية الرسوم الدراسية (غير متوفر حالياً)", "خطوة التقديم الأولى (غير متوفر حالياً)"]) assert.equal(html.includes(text), false, text);
  assert.equal(html.includes("تمويل حكومي كامل"), false);
  assert.equal(html.includes("not-for-live"), false);
  assert.equal(html.includes("مثال توضيحي"), false);
  assert.equal(html.includes("الجامعة / الجهة"), false, "A government scholarship need not have a university");
  assert.ok(html.includes("lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)]"));
  const partial = detailHelpers.parseScholarshipDetail({ ...projected, titleAr: null, descriptionAr: null, requirementsAr: null, studyLevel: null, fundingType: null, imageUrl: "javascript:alert(1)", verifiedDeadline: "2026-02-31T00:00:00Z" }, projected.slug);
  const missing = render(partial, false);
  for (const label of ["اسم المنحة", "نبذة المنحة", "نوع التمويل", "المستوى الدراسي", "صورة المنحة", "موعد التقديم"]) assert.ok(missing.includes(`${label} (غير متوفر حالياً)`), label);
  assert.equal(missing.includes("شروط التقديم (غير متوفر حالياً)"), false);
});

test("Structured legacy scholarship items are ignored by the simplified public detail", () => {
  const data = detailHelpers.parseScholarshipDetail({ ...projected,
    benefitsAr: ["تغطية منشورة", " ", "تغطية منشورة"],
    requirementItemsAr: ["وثيقة منشورة"],
    applicationStepsAr: ["الخطوة المنشورة الأولى", "الخطوة المنشورة الثانية"],
  }, projected.slug);
  assert.equal(data.benefitsAr, undefined);
  assert.equal(data.requirementItemsAr, undefined);
  assert.equal(data.applicationStepsAr, undefined);
  const html = render(data, false);
  for (const text of ["تغطية منشورة", "وثيقة منشورة", "الخطوة المنشورة الأولى", "خطوات تقديم منشورة."]) assert.equal(html.includes(text), false, text);
});

test("Published detail adapter uses the existing client and only necessary bounded real relationship lookups", async () => {
  const calls = [];
  let record = { ...projected, countryId: "c1" };
  let failLookup = false;
  let demoMode = false;
  const country = { id: "c1", slug: "romania", nameAr: "رومانيا" };
  const list = (items) => ({ items, pagination: { page: 1, limit: 50, total: items.length, totalPages: items.length ? 1 : 0 } });
  const local = loader({ "@/lib/public-content-mode": { isPublicDemoMode: () => demoMode }, "@/lib/api-client/public-content": {
    getScholarship: async (slug) => { calls.push(["scholarship", slug]); return record; },
    getCountries: async (params) => { calls.push(["countries", params]); if (failLookup) throw Error("offline"); return list([country]); },
    getUniversities: async (params) => { calls.push(["universities", params]); return list([{ id: "u1", slug: "actual-university", nameAr: "جامعة حقيقية" }]); },
  } });
  const api = local("lib/api-client/scholarship-detail.ts");
  const joined = await api.getPublishedScholarshipDetail(projected.slug);
  assert.equal(joined.status, "PUBLISHED");
  assert.equal(joined.country.nameAr, "رومانيا");
  assert.deepEqual(calls, [["scholarship", projected.slug], ["countries", { limit: 50, sort: "manual" }]]);
  calls.length = 0;
  record = { ...record, country, universityId: "u1" };
  const university = await api.getPublishedScholarshipDetail(projected.slug);
  assert.equal(university.university.nameAr, "جامعة حقيقية");
  assert.deepEqual(calls, [["scholarship", projected.slug], ["universities", { limit: 50, sort: "name" }]]);
  calls.length = 0;
  record = { ...record, country: undefined, universityId: null };
  failLookup = true;
  const failed = await api.getPublishedScholarshipDetail(projected.slug);
  assert.equal(failed.titleAr, projected.titleAr);
  assert.equal(failed.relationLookupFailed, true);
  const html = render(failed, false);
  assert.ok(html.includes("تعذّر تحميل بعض المعلومات المرتبطة"));
  assert.ok(html.includes("إعادة المحاولة"));
  assert.ok(html.includes(projected.titleAr));
  calls.length = 0;
  demoMode = true;
  await api.getPublishedScholarshipDetail(projected.slug);
  assert.deepEqual(calls, [["scholarship", projected.slug]], "Demo never performs Live lookups");
});

test("Invalid/unknown/unpublished scholarships are not substituted, and explicit malformed identity is an error", async () => {
  const { ApiError } = load("lib/api-client/error.ts");
  let record = projected;
  let error;
  let calls = 0;
  const local = loader({ "@/lib/public-content-mode": { isPublicDemoMode: () => false }, "@/lib/api-client/error": { ApiError }, "@/lib/api-client/public-content": { getScholarship: async () => { calls++; if (error) throw error; return record; } } });
  const api = local("lib/api-client/scholarship-detail.ts");
  for (const slug of ["../bad", "", "A-wrong", "x".repeat(121)]) await assert.rejects(api.getPublishedScholarshipDetail(slug), { status: 404 });
  assert.equal(calls, 0);
  for (const status of ["DRAFT", "ARCHIVED"]) { record = { ...projected, status }; await assert.rejects(api.getPublishedScholarshipDetail(projected.slug), { status: 404 }); }
  record = { ...projected, slug: "another-scholarship" };
  await assert.rejects(api.getPublishedScholarshipDetail(projected.slug), /identity/);
  error = new ApiError(404, "unknown");
  await assert.rejects(api.getPublishedScholarshipDetail("unknown-scholarship"), { status: 404 });
  error = new ApiError(503, "offline");
  await assert.rejects(api.getPublishedScholarshipDetail(projected.slug), { status: 503 });
});

test("SCHOLARSHIP FAQs use their scoped public endpoint, preserve display order and append later pages", async () => {
  const collection = (items = [], page = 1, total = items.length) => ({ items, pagination: { page, limit: 5, total, totalPages: Math.ceil(total / 5) } });
  let response = collection([
    { id: "faq-2", scope: "SCHOLARSHIP", questionAr: "السؤال الثاني", answerAr: "الإجابة الثانية", displayOrder: 2 },
    { id: "faq-1", scope: "SCHOLARSHIP", questionAr: "السؤال الأول", answerAr: "الإجابة الأولى", displayOrder: 1 },
  ]);
  const calls = [];
  const scoped = loader({ "@/lib/public-content-mode": { isPublicDemoMode: () => false }, "@/lib/api-client/server-client": { serverApiClient: { get: async (url, config) => { calls.push({ url, config }); return { data: { success: true, data: response } }; } } } });
  const { loadScholarshipFaqs } = scoped("lib/api-client/scholarship-faq-actions.ts");
  const result = await loadScholarshipFaqs("real-scholarship");
  assert.equal(result.ok, true);
  assert.deepEqual(result.data.items.map((item) => item.id), ["faq-1", "faq-2"]);
  assert.deepEqual(calls[0], { url: "/scholarships/real-scholarship/faqs", config: { params: { page: 1, limit: 5 }, timeout: 12000 } });
  response = collection([{ id: "wrong", scope: "GLOBAL", questionAr: "x", answerAr: "y", displayOrder: 1 }]);
  assert.equal((await loadScholarshipFaqs("real-scholarship")).ok, false);
  const captures = [];
  let state;
  const client = loader({ "next/link": ({ href, children, ...props }) => React.createElement("a", { href, ...props }, children), "next/image": ({ src, alt, className }) => React.createElement("img", { src, alt, className }), "next/navigation": { useRouter: () => ({ refresh() {} }) }, "@tanstack/react-query": { useInfiniteQuery: (options) => { captures.push(options); return state ?? { data: options.initialData, hasNextPage: false }; } } });
  const Component = client("components/public/scholarship-live-faq.tsx").ScholarshipLiveFaq;
  state = { data: { pages: [collection([{ id: "f1", question: "واحد", answer: "أ", displayOrder: 2 }]), collection([{ id: "f1", question: "واحد", answer: "أ", displayOrder: 2 }, { id: "f2", question: "اثنان", answer: "ب", displayOrder: 1 }], 2, 7)] }, hasNextPage: true };
  const html = renderToStaticMarkup(React.createElement(Component, { slug: "real-scholarship", initial: { ok: false } }));
  assert.equal((html.match(/<summary/g) ?? []).length, 2);
  assert.ok(html.indexOf("اثنان") < html.indexOf("واحد"));
  assert.deepEqual(captures.at(-1).queryKey, ["scholarship-detail-faq", "real-scholarship"]);
  assert.equal(captures.at(-1).getNextPageParam(collection([], 1, 6)), 2);
});
