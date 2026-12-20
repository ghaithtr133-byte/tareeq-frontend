"use client";

import { useState } from "react";
import Image from "next/image";
import { GraduationCap } from "lucide-react";

function supportsOptimization(src: string) {
  if (src.startsWith("/")) return true;
  try {
    const url = new URL(src);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com" && url.pathname.startsWith("/vdttymp3/");
  } catch { return false; }
}

export function ScholarshipDetailImage({ src, alt, preload = false, sizes = "100vw" }: { src?: string | null; alt: string; preload?: boolean; sizes?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <div role="img" aria-label="صورة المنحة (غير متوفر حالياً)" className="flex h-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#25618E] via-[#143C63] to-[#082B50] text-[#E2BD73]"><GraduationCap className="size-16 sm:size-24" strokeWidth={1.1} aria-hidden="true" /><span className="px-3 text-center text-xs text-white/80">صورة المنحة (غير متوفر حالياً)</span></div>;
  return supportsOptimization(src) ? <Image src={src} alt={alt} fill sizes={sizes} preload={preload} onError={() => setFailed(true)} className="object-cover" /> : (
    // eslint-disable-next-line @next/next/no-img-element -- Preserve published media without changing global image-domain configuration.
    <img src={src} alt={alt} loading={preload ? "eager" : "lazy"} onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />
  );
}
