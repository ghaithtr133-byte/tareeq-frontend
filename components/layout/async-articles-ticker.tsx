import { ArticlesTicker } from "@/components/layout/articles-ticker";
import { getArticleTickerPage } from "@/lib/article-ticker-server";
import { isPublicDemoMode } from "@/lib/public-content-mode";

/** Keep the existing request/failure policy, without blocking the whole public shell. */
export async function AsyncArticlesTicker() {
  const page = await getArticleTickerPage().catch(() => null);
  return <ArticlesTicker initialPage={page} renderedAt={Date.now()} live={!isPublicDemoMode()} />;
}
