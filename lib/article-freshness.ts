/** A foreground timer, focus and history restoration share one cooldown and one in-flight check. */
export const ARTICLE_FRESHNESS_MS = 60_000;

export function observeArticleFreshness(renderedAt: number, refresh: (signal: AbortSignal) => void | Promise<void>) {
  const controller = new AbortController();
  let lastAttempt = Math.min(renderedAt, Date.now());
  let timer: number | undefined;
  let pending = false;

  async function check() {
    window.clearTimeout(timer);
    if (controller.signal.aborted || document.visibilityState !== "visible" || pending) return;
    const remaining = lastAttempt + ARTICLE_FRESHNESS_MS - Date.now();
    if (remaining > 0) {
      timer = window.setTimeout(check, remaining);
      return;
    }
    lastAttempt = Date.now();
    pending = true;
    try {
      await refresh(controller.signal);
    } finally {
      pending = false;
      if (!controller.signal.aborted) timer = window.setTimeout(check, Math.max(0, lastAttempt + ARTICLE_FRESHNESS_MS - Date.now()));
    }
  }

  void check();
  document.addEventListener("visibilitychange", check);
  window.addEventListener("focus", check);
  window.addEventListener("pageshow", check);
  return () => {
    controller.abort();
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", check);
    window.removeEventListener("focus", check);
    window.removeEventListener("pageshow", check);
  };
}
