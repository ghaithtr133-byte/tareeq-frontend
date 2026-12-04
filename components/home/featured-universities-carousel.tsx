"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { HomeLink as Link } from "@/components/home/home-primitives";
import { ChevronLeft, ChevronRight, GraduationCap } from "lucide-react";

import styles from "./featured-universities-carousel.module.css";
import { homeCardText } from "@/lib/homepage-card-content";
import { CountryFlag } from "@/components/public/country-flag";

export type FeaturedUniversity = {
  id: string;
  title: string;
  href: string;
  countryName?: string;
  countrySlug?: string;
  countryCode?: string | null;
  city?: string;
  universityType?: string;
  logo?: string;
};

function UniversityFlag({ countryCode, countryName }: { countryCode?: string | null; countryName?: string }) {
  return <CountryFlag countryCode={countryCode} name={countryName ?? "الدولة"} className={styles.flagImage} />;
}

export function FeaturedUniversitiesCarousel({ items }: { items: FeaturedUniversity[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ index: 0, max: 0, measured: false });

  const updatePosition = useCallback(() => {
    const track = trackRef.current;
    const card = track?.firstElementChild as HTMLElement | null;
    if (!track || !card) return;
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    const step = card.getBoundingClientRect().width + gap;
    const visible = Math.max(1, Math.floor((track.clientWidth + gap + 1) / step));
    const max = Math.max(0, items.length - visible);
    const index = Math.min(max, Math.max(0, Math.round(-track.scrollLeft / step)));
    setPosition({ index, max, measured: true });
  }, [items.length]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const observer = new ResizeObserver(updatePosition);
    observer.observe(track);
    if (track.firstElementChild) observer.observe(track.firstElementChild);
    track.addEventListener("scroll", updatePosition, { passive: true });
    updatePosition();
    return () => {
      observer.disconnect();
      track.removeEventListener("scroll", updatePosition);
    };
  }, [updatePosition]);

  function move(direction: -1 | 1) {
    const track = trackRef.current;
    const card = track?.firstElementChild as HTMLElement | null;
    if (!track || !card) return;
    const next = Math.min(position.max, Math.max(0, position.index + direction));
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    const step = card.getBoundingClientRect().width + gap;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: -next * step, behavior: reduceMotion ? "auto" : "smooth" });
    setPosition((current) => ({ ...current, index: next }));
  }

  return (
    <div className={styles.frame}>
      <div className={styles.carousel}>
        <div
          id="featured-universities-track"
          ref={trackRef}
          className={styles.track}
          role="region"
          aria-label="الجامعات المميزة"
          dir="rtl"
          tabIndex={0}
          data-all-visible={position.measured && position.max === 0}
        >
          {items.map((item) => (
            <Link key={item.id} href={item.href} className={styles.card}>
              <span className={styles.flag}>
                <UniversityFlag countryCode={item.countryCode} countryName={item.countryName} />
              </span>
              <span className={styles.logoArea}>
                {item.logo ? <Image src={item.logo} alt={`شعار ${item.title}`} draggable={false} width={145} height={90} className={styles.logo} /> : <span className={styles.logoFallback} aria-label={homeCardText(undefined, "شعار الجامعة")}><GraduationCap aria-hidden="true" /></span>}
              </span>
              <span className={styles.name}>{item.title}</span>
              <span className={styles.country}>{homeCardText(item.countryName, "الدولة")}</span>
              <span className={styles.badges}>
                <span className={styles.badge}>{homeCardText(item.universityType, "نوع الجامعة")}</span>
                <span className={styles.badge}>{homeCardText(item.city, "المدينة")}</span>
              </span>
            </Link>
          ))}
        </div>
        {position.max > 0 ? (
          <div className={styles.controls}>
            <button type="button" onClick={() => move(-1)} disabled={position.index === 0} aria-controls="featured-universities-track" aria-label="الجامعة السابقة" className={styles.arrow}>
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => move(1)} disabled={position.index === position.max} aria-controls="featured-universities-track" aria-label="الجامعة التالية" className={styles.arrow}>
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
