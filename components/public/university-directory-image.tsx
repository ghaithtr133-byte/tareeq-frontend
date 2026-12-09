"use client";

import Image from "next/image";
import { useState } from "react";
import { GraduationCap } from "lucide-react";

function isOptimizableSource(src: string) {
  if (src.startsWith("/")) return true;
  try {
    const url = new URL(src);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com" && url.pathname.startsWith("/vdttymp3/");
  } catch {
    return false;
  }
}

/** Cloudinary media uses Next Image; legacy external sources retain the existing safe fallback path. */
export function UniversityDirectoryImage({ src, alt, className = "aspect-[16/9]", unavailableLabel, sizes = "100vw", preload = false }: { src: string | null; alt: string; className?: string; unavailableLabel?: string; sizes?: string; preload?: boolean }) {
  const [failed, setFailed] = useState(false);
  return <div className={`relative overflow-hidden bg-[#EAF0F6] ${className}`}>{src && !failed ? (
    isOptimizableSource(src) ? <Image src={src} alt={alt} fill sizes={sizes} preload={preload} onError={() => setFailed(true)} className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" /> :
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" />
  ) : <div className="grid h-full place-items-center text-[#A9BDCE]" aria-hidden={unavailableLabel ? undefined : true}>{unavailableLabel ? <span className="flex flex-col items-center gap-2 px-3 text-center text-sm leading-6"><GraduationCap className="size-14" strokeWidth={1.2} aria-hidden="true" /><span>{unavailableLabel}</span></span> : <GraduationCap className="size-14" strokeWidth={1.2} />}</div>}</div>;
}
