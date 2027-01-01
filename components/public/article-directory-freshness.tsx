"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { observeArticleFreshness } from "@/lib/article-freshness";

/** Ordinary navigation already gets SSR. History/tab restoration can reuse its snapshot. */
export function ArticleDirectoryFreshness({ renderedAt }: { renderedAt: number }) {
  const router = useRouter();
  const lastAttempt = useRef(0);
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    if (pending) return;
    return observeArticleFreshness(Math.max(renderedAt, lastAttempt.current), () => {
      lastAttempt.current = Date.now();
      startTransition(() => router.refresh());
    });
  }, [renderedAt, router, pending]);
  return null;
}
