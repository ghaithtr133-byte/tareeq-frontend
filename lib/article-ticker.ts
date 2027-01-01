export type ArticleTickerItem = {
  id: string;
  slug: string;
  titleAr: string;
  publishedAt: string | null;
  coverImageUrl?: string | null;
  coverImageAltAr?: string | null;
};

export type ArticleTickerPage = {
  items: ArticleTickerItem[];
  page: number;
  totalPages: number;
};

export type ArticleTickerRailItem = ArticleTickerItem & {
  copy: 0 | 1;
};

type TickerArticleSource = ArticleTickerItem & { status?: string; featured?: boolean };

/** Public article lists are published-only projections; retain only explicitly featured records. */
export function toArticleTickerItems(articles: readonly TickerArticleSource[]): ArticleTickerItem[] {
  const ids = new Set<string>();
  const slugs = new Set<string>();
  return articles
    .filter((article) => {
      if ((article.status !== undefined && article.status !== "PUBLISHED") || article.featured !== true ||
          !article.id || !article.slug || !article.titleAr || ids.has(article.id) || slugs.has(article.slug)) return false;
      ids.add(article.id);
      slugs.add(article.slug);
      return true;
    })
    .map(({ id, slug, titleAr, publishedAt, coverImageUrl, coverImageAltAr }) => ({ id, slug, titleAr, publishedAt, coverImageUrl, coverImageAltAr }));
}

/**
 * The second sequence makes the CSS marquee seamless. Keep its identity
 * explicit so it is presentational only and cannot replace a real link.
 */
export function createArticleTickerRail(
  items: readonly ArticleTickerItem[],
): ArticleTickerRailItem[] {
  return [0, 1].flatMap((copy) =>
    items.map((item) => ({ ...item, copy: copy as 0 | 1 })),
  );
}

export function tickerPage(value: string | null) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 10_000 ? parsed : 1;
}

/** Preserve the animated rail when a check returns the same ordered snapshot. */
export function reconcileTickerItems(current: ArticleTickerItem[], incoming: ArticleTickerItem[]) {
  const unchanged = current.length === incoming.length && current.every((item, index) => {
    const next = incoming[index];
    return item.id === next.id && item.slug === next.slug && item.titleAr === next.titleAr &&
      item.publishedAt === next.publishedAt && item.coverImageUrl === next.coverImageUrl && item.coverImageAltAr === next.coverImageAltAr;
  });
  return unchanged ? current : incoming;
}

/** A confirmed empty page clears the rail. A failed check leaves its last snapshot in place. */
export async function fetchArticleTickerPage(signal: AbortSignal): Promise<ArticleTickerPage | undefined> {
  try {
    const response = await fetch("/api/articles/ticker", {
      signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    });
    if (!response.ok) return;
    const page = await response.json();
    if (page?.page === 1 && Array.isArray(page.items) &&
        page.items.every((item: ArticleTickerItem) => item && typeof item.id === "string" &&
          typeof item.slug === "string" && typeof item.titleAr === "string")) return page;
  } catch {
    // A failed or cancelled refresh can be retried on the next foreground check.
  }
}
