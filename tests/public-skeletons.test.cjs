/* eslint-disable @typescript-eslint/no-require-imports -- Render real components with isolated Next.js boundaries. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

function loader(overrides = {}) {
  const cache = new Map();
  function load(relative) {
    const filename = path.resolve(__dirname, "..", relative);
    if (cache.has(filename)) return cache.get(filename).exports;
    const instance = new Module(filename, module);
    cache.set(filename, instance);
    instance.filename = filename;
    instance.paths = Module._nodeModulePaths(path.dirname(filename));
    const original = instance.require.bind(instance);
    instance.require = (name) => {
      if (name in overrides) return overrides[name];
      if (name === "server-only") return {};
      const target = name.startsWith("@/") ? path.resolve(__dirname, "..", name.slice(2)) : name.startsWith(".") ? path.resolve(path.dirname(filename), name) : null;
      if (target) for (const extension of [".tsx", ".ts"]) if (fs.existsSync(target + extension)) return load(path.relative(path.resolve(__dirname, ".."), target + extension));
      return original(name);
    };
    instance._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { fileName: filename, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText, filename);
    return instance.exports;
  }
  return load;
}
const boundary = {
  "next/link": ({ children, ...props }) => React.createElement("a", props, children),
  "next/image": ({ src, alt, className }) => React.createElement("img", { src, alt, className }),
};
const load = loader(boundary);
const { PublicPageSkeleton, SkeletonResults } = load("components/public/content-skeletons.tsx");
const render = (component, props) => renderToStaticMarkup(React.createElement(component, props));

test("every audited inner route has the matching loading variant, rather than inheriting a directory for its detail", () => {
  const routes = { "study-abroad": "destinations", "study-abroad/[slug]": "country", universities: "universities", "universities/[slug]": "university", scholarships: "scholarships", "scholarships/[slug]": "scholarship", services: "services", "services/[slug]": "service", articles: "articles", "articles/[slug]": "article" };
  for (const [route, page] of Object.entries(routes)) {
    const Loading = load(`app/${route}/loading.tsx`).default;
    const html = render(Loading);
    assert.ok(html.includes(`data-public-skeleton="${page}"`), route);
    assert.ok(html.includes('aria-busy="true"'));
    assert.equal((html.match(/role="status"/g) ?? []).length, 1);
    assert.equal(/<(?:a|button|input|select)\b/.test(html), false, "Skeletons never impersonate interactive controls");
  }
});

test("card variants expose actual image/title/metadata/CTA geometry with safe responsive grids and reduced motion", () => {
  for (const kind of ["country", "university", "scholarship", "article", "service"]) {
    const html = render(SkeletonResults, { kind, count: 3 });
    assert.ok(html.includes(`data-skeleton-grid="${kind}"`));
    assert.equal((html.match(/flex min-w-0 flex-col overflow-hidden/g) ?? []).length, 3);
    assert.ok(html.includes("motion-safe:animate-pulse motion-reduce:animate-none"));
    assert.ok(html.includes('aria-hidden="true"'));
    assert.equal(/<(?:a|button|input|select)\b/.test(html), false);
  }
  assert.ok(render(PublicPageSkeleton, { page: "universities" }).includes("lg:grid-cols-[18rem_minmax(0,1fr)]"));
  assert.ok(render(PublicPageSkeleton, { page: "country" }).includes("md:grid-cols-[3fr_2fr]"));
  assert.ok(render(PublicPageSkeleton, { page: "scholarship" }).includes("lg:grid-cols-[1fr_2.2fr]"));
});

test("Homepage fallback reuses the actual static hero and never fabricates counts; other routes use a neutral shell", () => {
  const homeLoad = loader({ ...boundary, "next/navigation": { usePathname: () => "/" } })("app/loading.tsx").default;
  const html = render(homeLoad);
  assert.ok(html.includes('id="hero-title"'));
  assert.ok(html.includes("study-abroad-student-landmarks.png"));
  assert.ok(html.includes("طريقك نحو جامعة أحلامك يبدأ من هنا"));
  assert.ok(html.includes('href="/study-abroad"'));
  assert.ok(html.includes("lg:min-h-[29rem]"));
  assert.equal(html.includes("أرقام للعرض التجريبي فقط"), false);
  assert.equal((html.match(/data-home-loading-section=/g) ?? []).length, 6);
  assert.ok(html.includes('data-home-loading-section="faqs"'));
  assert.ok(html.includes("lg:grid-cols-4"));
  const other = loader({ ...boundary, "next/navigation": { usePathname: () => "/contact" } })("app/loading.tsx").default;
  assert.equal(render(other).includes('id="hero-title"'), false);
});

test("loading integration stays inside genuine pending states and does not add fetching or delays", () => {
  const read = (file) => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
  for (const file of ["article-directory-filters", "scholarship-directory-filters", "study-abroad-filters"]) {
    const source = read(`components/public/${file}.tsx`);
    assert.ok(source.includes("SkeletonResults"));
    assert.ok(source.includes("children"));
  }
  const related = read("components/public/university-detail-scholarships.tsx");
  assert.ok(related.includes("query.isPending && !items.length"));
  assert.ok(related.includes("query.isError || query.isFetchNextPageError"));
  assert.ok(related.includes("query.isFetchingNextPage ?"));
  assert.equal(read("components/public/content-skeletons.tsx").includes("setTimeout"), false);
});

test("Ticker fetch no longer blocks the root loading shell; empty/error responses still omit it", async () => {
  const page = { items: [{ id: "example", title: "مقال", href: "/articles/study-guide" }], page: 1, totalPages: 1 };
  const tickerBoundary = { "@/components/layout/articles-ticker": { ArticlesTicker: ({ initialPage }) => React.createElement("div", { "data-ticker-items": initialPage?.items.length ?? 0 }) } };
  for (const result of [page, { ...page, items: [] }, null]) {
    let calls = 0;
    const local = loader({ ...tickerBoundary, "@/lib/article-ticker-server": { getArticleTickerPage: async () => { calls++; if (!result) throw Error("offline"); return result; } } });
    const html = renderToStaticMarkup(await local("components/layout/async-articles-ticker.tsx").AsyncArticlesTicker());
    assert.equal(calls, 1);
    assert.ok(html.includes(`data-ticker-items="${result?.items.length ?? 0}"`), "Even an empty initial snapshot mounts the refresh boundary");
  }
  const layout = fs.readFileSync(path.resolve(__dirname, "../app/layout.tsx"), "utf8");
  assert.ok(layout.includes("<Suspense fallback="));
  assert.equal(layout.includes("await getArticleTickerPage"), false);
});

test("initial SSR includes canonical ticker links and a failed or empty initial page renders no rail", () => {
  const scoped = loader({ ...boundary, "next/navigation": { usePathname: () => "/articles" } });
  const { ArticlesTicker } = scoped("components/layout/articles-ticker.tsx");
  const props = { live: true, renderedAt: 100 };
  const items = ["newest", "older"].map(slug => ({ id: slug, slug, titleAr: slug, publishedAt: null }));
  const html = render(ArticlesTicker, { ...props, initialPage: { items, page: 1, totalPages: 80 } });
  assert.ok(html.indexOf('href="/articles/newest"') < html.indexOf('href="/articles/older"'));
  assert.equal((html.match(/href="\/articles\/newest"/g) ?? []).length, 2, "one link and its decorative copy");
  assert.equal((html.match(/aria-hidden="true" tabindex="-1"/g) ?? []).length, 2);
  assert.equal(render(ArticlesTicker, { ...props, initialPage: null }), "");
  assert.equal(render(ArticlesTicker, { ...props, initialPage: { items: [], page: 1, totalPages: 0 } }), "");
});

test("the mounted rail receives later publications without pagination and recovers from an empty start", async (t) => {
  let refresh;
  let cursor = 0;
  const slots = [];
  const effects = [];
  // Keep effect dependencies and state across renders; the scheduler's timing is tested separately.
  const hooks = { ...React, useLayoutEffect() {}, useRef(value) { return { current: value }; },
    useState(initial) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = initial;
      return [slots[i], update => { slots[i] = typeof update === "function" ? update(slots[i]) : update; }];
    },
    useEffect(effect, deps) {
      const i = cursor++;
      if (!slots[i] || deps.some((dep, index) => dep !== slots[i][index])) effects.push(effect);
      slots[i] = deps;
    },
  };
  global.window = { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) };
  t.after(() => { delete global.window; });
  const read = t.mock.method(globalThis, "fetch");
  const scoped = loader({ ...boundary, react: hooks, "next/navigation": { usePathname: () => "/" },
    "@/lib/article-freshness": { observeArticleFreshness(_at, callback) { refresh = callback; } },
  });
  const { ArticlesTicker } = scoped("components/layout/articles-ticker.tsx");
  const props = { initialPage: null, renderedAt: 1, live: true };
  const frame = () => {
    cursor = 0;
    const html = renderToStaticMarkup(ArticlesTicker(props));
    effects.splice(0).forEach(effect => effect());
    return html;
  };
  assert.equal(frame(), "");
  assert.equal(read.mock.callCount(), 0);
  const signal = new AbortController().signal;
  const page = { items: [{ id: "fresh", slug: "fresh", titleAr: "جديد", publishedAt: null }], page: 1, totalPages: 25 };
  read.mock.mockImplementation(async () => Response.json(page));
  await refresh(signal);
  assert.ok(frame().includes('href="/articles/fresh"'));
  read.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  await refresh(signal);
  assert.ok(frame().includes('href="/articles/fresh"'));
  read.mock.mockImplementation(async () => Response.json({ ...page, items: [], totalPages: 0 }));
  await refresh(signal);
  assert.equal(frame(), "");
  assert.equal(read.mock.callCount(), 3);
});

test("successful compact ticker responses allow a short shared cache and failures cannot be cached", async () => {
  const page = { items: [], page: 1, totalPages: 0 };
  let fail = false;
  const calls = [];
  const scoped = loader({ "@/lib/article-ticker-server": { getArticleTickerPage: async number => {
    calls.push(number);
    if (fail) throw Error("offline");
    return page;
  } } });
  const { GET } = scoped("app/api/articles/ticker/route.ts");
  const request = { nextUrl: new URL("https://example.test/api/articles/ticker") };
  const ok = await GET(request);
  assert.deepEqual(await ok.json(), page);
  assert.match(ok.headers.get("cache-control"), /s-maxage=15/);
  fail = true;
  const unavailable = await GET(request);
  assert.equal(unavailable.status, 503);
  assert.equal(unavailable.headers.get("cache-control"), "no-store");
  assert.deepEqual(calls, [1, 1]);
});

// Reuse the same real renderer for local, non-route visual fixtures when needed.
module.exports = { loader, boundary, render };
