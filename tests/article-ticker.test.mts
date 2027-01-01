import assert from "node:assert/strict";
import test from "node:test";

import { ARTICLE_FRESHNESS_MS, observeArticleFreshness } from "../lib/article-freshness.ts";
import { createArticleTickerRail, fetchArticleTickerPage, reconcileTickerItems, tickerPage, toArticleTickerItems } from "../lib/article-ticker.ts";

test("the article ticker accepts featured published Public projections and rejects drafts or non-featured articles", () => {
  const firstPage = toArticleTickerItems([
    { id: "one", slug: "one", titleAr: "المقال الأول", publishedAt: "2026-10-03T00:00:00.000Z", status: "PUBLISHED", featured: true },
    { id: "projection", slug: "projection", titleAr: "مقال من الإسقاط العام", publishedAt: null, featured: true },
    { id: "draft", slug: "draft", titleAr: "مسودة", publishedAt: null, status: "DRAFT", featured: true },
    { id: "regular", slug: "regular", titleAr: "مقال عادي", publishedAt: null, featured: false },
  ]);
  assert.deepEqual(firstPage.map((item) => item.id), ["one", "projection"]);
});

test("the article ticker accepts only positive bounded page parameters", () => {
  assert.equal(tickerPage("3"), 3);
  assert.equal(tickerPage("0"), 1);
  assert.equal(tickerPage("not-a-page"), 1);
  assert.equal(tickerPage("10001"), 1);
});

test("the marquee keeps each article link in the primary rail and gives its seamless copy a stable identity", () => {
  const items = [
    { id: "four", slug: "article-four", titleAr: "المقال الرابع", publishedAt: null },
    { id: "five", slug: "article-five", titleAr: "المقال الخامس", publishedAt: null },
  ];

  const rail = createArticleTickerRail(items);
  assert.deepEqual(rail.map((item) => `${item.id}-${item.copy}`), ["four-0", "five-0", "four-1", "five-1"]);
  assert.deepEqual(rail.filter((item) => item.copy === 0).map((item) => item.slug), ["article-four", "article-five"]);
});

test("a replacement page keeps Backend order, removes withdrawn rows and deduplicates IDs and links", () => {
  const article = (id: string, slug = id) => ({ id, slug, titleAr: id, publishedAt: null, featured: true });
  const updated = toArticleTickerItems([
    article("new"), article("new", "alias"), article("other-id", "new"), article("older"),
    { ...article("removed"), status: "ARCHIVED" }, { ...article("ordinary"), featured: false },
  ]);
  const previous = [article("older"), article("removed")];
  assert.deepEqual(reconcileTickerItems(previous, updated).map(item => item.id), ["new", "older"]);
  assert.equal(reconcileTickerItems(updated, structuredClone(updated)), updated);
  assert.deepEqual(reconcileTickerItems(updated, []), []);
});

test("the ticker checks only the head page, accepts empty and distinguishes failed refreshes", async (t) => {
  const items = [{ id: "new", slug: "new", titleAr: "جديد", publishedAt: null }];
  const page = { items, page: 1, totalPages: 83 };
  const get = t.mock.method(globalThis, "fetch", async () => Response.json(page));
  const signal = new AbortController().signal;
  assert.deepEqual(await fetchArticleTickerPage(signal), page);
  assert.equal(get.mock.callCount(), 1);
  assert.equal(get.mock.calls[0].arguments[0], "/api/articles/ticker");
  get.mock.mockImplementation(async () => Response.json({ ...page, items: [], totalPages: 0 }));
  assert.deepEqual((await fetchArticleTickerPage(signal))?.items, []);
  get.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  assert.equal(await fetchArticleTickerPage(signal), undefined);
  get.mock.mockImplementation(async () => Response.json({ items: {} }));
  assert.equal(await fetchArticleTickerPage(signal), undefined);
});

test("foreground timer, focus and restored pages share a cooldown, abort and never overlap", async (t) => {
  let now = 1000;
  t.mock.method(Date, "now", () => now);
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const timers = new Map<number, () => void>();
  let nextTimer = 0;
  const win = Object.assign(new EventTarget(), {
    setTimeout(fn: () => void) { timers.set(++nextTimer, fn); return nextTimer; },
    clearTimeout(id: number) { timers.delete(id); },
  });
  Object.assign(globalThis, { window: win, document: doc });
  t.after(() => { Reflect.deleteProperty(globalThis, "window"); Reflect.deleteProperty(globalThis, "document"); });
  let calls = 0;
  let finish!: () => void;
  let request!: AbortSignal;
  const stop = observeArticleFreshness(now, (signal) => {
    calls++;
    request = signal;
    return new Promise<void>(resolve => { finish = resolve; });
  });
  win.dispatchEvent(new Event("focus"));
  assert.equal(calls, 0);
  now += ARTICLE_FRESHNESS_MS;
  doc.visibilityState = "hidden";
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(timers.size, 0);
  doc.visibilityState = "visible";
  doc.dispatchEvent(new Event("visibilitychange"));
  now += ARTICLE_FRESHNESS_MS;
  win.dispatchEvent(new Event("pageshow"));
  assert.equal(calls, 1);
  finish();
  await Promise.resolve();
  [...timers.values()][0]();
  assert.equal(calls, 2);
  stop();
  assert.equal(request.aborted, true);
  finish();
  await Promise.resolve();
  assert.equal(timers.size, 0);
});
