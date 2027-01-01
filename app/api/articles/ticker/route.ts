import { NextResponse, type NextRequest } from "next/server";

import { tickerPage } from "@/lib/article-ticker";
import { getArticleTickerPage } from "@/lib/article-ticker-server";

export const dynamic = "force-dynamic";

/** Internal compact ticker adapter; it does not add or proxy a Backend contract. */
export async function GET(request: NextRequest) {
  try {
    const page = tickerPage(request.nextUrl.searchParams.get("page"));
    const result = await getArticleTickerPage(page);
    return NextResponse.json(result, { headers: { "Cache-Control": "public, max-age=0, s-maxage=15, must-revalidate" } });
  } catch {
    return NextResponse.json({ message: "Article ticker content is unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
