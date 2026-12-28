"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { BannerSummary, MovieSummary } from "@/lib/types";
import { HeroBannerSkeleton } from "./skeletons";

interface HeroSlide {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  href: string;
  label: string;
}

interface HeroBannerProps {
  movies: MovieSummary[];
  banners?: BannerSummary[];
  loading?: boolean;
}

function toSlides(
  movies: MovieSummary[],
  banners: BannerSummary[],
): HeroSlide[] {
  if (banners.length) {
    return banners
      .filter((banner) => banner.desktopImageUrl)
      .map((banner) => ({
        id: banner.id,
        title: banner.title,
        description: null,
        imageUrl: banner.desktopImageUrl,
        href: banner.linkUrl ?? "/movies",
        label: "Featured at Heritage",
      }));
  }

  return movies.map((movie) => ({
    id: movie.id,
    title: movie.title,
    description: movie.synopsis,
    imageUrl: movie.backdropUrl ?? movie.posterUrl,
    href: `/movies/${movie.slug}`,
    label: "Featured Movie",
  }));
}

export default function HeroBanner({
  movies,
  banners = [],
  loading = false,
}: HeroBannerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const slides = toSlides(movies, banners);
  const active = slides.length
    ? slides[Math.min(activeIndex, slides.length - 1)]
    : null;

  useEffect(() => {
    if (slides.length <= 1) return;

    const interval = setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length);
    }, 7000);

    return () => clearInterval(interval);
  }, [slides.length]);

  if (!active && loading) return <HeroBannerSkeleton />;

  if (!active) {
    return (
      <section
        className="
          items-center justify-center
          flex
          h-[85vh]
          text-white
          bg-neutral-950
        "
      >
        <p>Discover what&apos;s coming to Heritage Cinema.</p>
      </section>
    );
  }

  return (
    <section
      className="
        relative isolate items-end
        flex overflow-hidden
        h-[85vh] min-h-[550px] w-full
        text-white
        bg-neutral-950
      "
    >
      {active.imageUrl ? (
        <div
          key={active.id}
          className="
            absolute inset-0 -z-10 fade-in duration-1000
            animate-in
          "
        >
          <Image
            src={active.imageUrl}
            alt={active.title}
            fill
            priority
            sizes="100vw"
            className="
              object-cover object-center
            "
          />
        </div>
      ) : null}

      <div
        className="
          absolute inset-0 -z-10
          bg-gradient-to-r from-black/85 via-black/40 to-transparent
        "
      />

      <div
        className="
          absolute inset-0 -z-10
          bg-gradient-to-t from-black/75 via-transparent to-black/10
        "
      />

      <div
        className="
          w-full max-w-[1400px]
          mx-auto px-6 pb-24
          md:px-16
          lg:px-24
        "
      >
        <div
          className="
            max-w-2xl
          "
        >
          <span
            className="
              uppercase
              inline-block
              mb-5
              text-xs font-bold tracking-[0.25em] text-amber-400
            "
          >
            {active.label}
          </span>

          <h1
            className="
              mb-5
              font-[family-name:var(--hc-font-display)] text-5xl font-semibold tracking-tight
              md:text-7xl
            "
          >
            {active.title}
          </h1>

          {active.description ? (
            <p
              className="
                max-w-xl
                mb-8
                text-sm leading-7 text-white/75
                md:text-base
              "
            >
              {active.description}
            </p>
          ) : (
            <div className="mb-8" />
          )}

          <div
            className="
              items-center gap-4
              flex
            "
          >
            <Link
              href={active.href}
              className="
                transition hover:bg-amber-300
                px-7 py-3
                font-semibold text-black
                bg-amber-400
                rounded-md
              "
            >
              Explore Movie
            </Link>

            {slides.length > 1 ? (
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((current) => (current + 1) % slides.length)
                }
                className="
                  transition hover:bg-white/10
                  px-7 py-3
                  font-semibold
                  rounded-md border border-white/40
                "
              >
                Next Feature
              </button>
            ) : null}
          </div>
        </div>

        {slides.length > 1 ? (
          <div
            className="
              items-center gap-2
              flex
              mt-12
            "
          >
            {slides.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`Show ${slide.title}`}
                aria-current={
                  Math.min(activeIndex, slides.length - 1) === index
                    ? "true"
                    : undefined
                }
                className={`
                  duration-300
                  h-1
                  rounded-full
                  transition-all
                  ${
                    Math.min(activeIndex, slides.length - 1) === index
                      ? "w-12 bg-amber-400"
                      : "w-5 bg-white/40 hover:bg-white/70"
                  }
                `}
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
