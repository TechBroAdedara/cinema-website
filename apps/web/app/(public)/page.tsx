"use client";
import Link from "next/link";
import HeroBanner from "@/components/hero-banner";
import { useCinemaLocation } from "@/components/location-context";
import { MovieCard } from "@/components/movie-card";
import { OfferStrip } from "@/components/offer-strip";
import { MovieGridSkeleton } from "@/components/skeletons";
import { useGetBanners } from "@/hooks/banners";
import { useGetMovies } from "@/hooks/movies";

export default function HomePage() {
  const { selectedLocation } = useCinemaLocation();
  const { banners, isLoading: bannersLoading } = useGetBanners(
    selectedLocation?.id,
  );
  const { movies, isLoading } = useGetMovies();
  const nowShowing = movies.filter((movie) => movie.status === "NOW_SHOWING");
  const comingSoon = movies.filter((movie) => movie.status === "COMING_SOON");

  return (
    <main
      className="
				flex flex-col
			"
    >
      <section
        className="
					flex flex-col
					h-[90vh]
				"
      >
        <HeroBanner
          movies={movies}
          banners={banners}
          loading={isLoading || bannersLoading}
        />
      </section>
      <section
        className="
					gap-12
					flex flex-col
					w-[80vw]
					m-auto py-2
				"
      >
        <section>
          <div
            className="
							items-end justify-between
							flex
							max-[760px]:items-start max-[760px]:gap-4
							mb-8
						"
          >
            <div>
              <span
                className="
									uppercase
									block
									text-(--hc-color-accent) text-[0.72rem] font-[750] tracking-[0.18em]
								"
              >
                On the screen now
              </span>
              <h2
                className="
									m-0
									font-(family-name:--hc-font-display) text-[clamp(2rem,4vw,3rem)] font-medium tracking-[-0.035em]
								"
              >
                Now showing
              </h2>
            </div>
            <Link
              href="/now-showing"
              className="
								hover:text-[#fff0bb]
								max-[760px]:pt-6
								text-(--hc-color-accent-strong) text-[0.92rem] font-semibold
							"
            >
              See all films ↗
            </Link>
          </div>
          {isLoading ? (
            <MovieGridSkeleton count={4} home />
          ) : nowShowing.length ? (
            <div
              className="
								gap-5
								grid grid-cols-4
								max-[760px]:grid-cols-2 max-[480px]:gap-[0.8rem]
							"
            >
              {nowShowing.slice(0, 4).map((movie) => (
                <MovieCard key={movie.id} movie={movie} />
              ))}
            </div>
          ) : (
            <div
              className="
								p-[1.6rem]
								text-(--hc-color-muted)
								bg-(--hc-color-surface)
								rounded-(--hc-radius-md) border border-(--hc-color-border)
							"
            >
              New screenings are on their way. Check back soon.
            </div>
          )}
        </section>

        {/* Displays if there are special cinema offers */}
        <OfferStrip />

        {/* Coming Soon Section */}
        <section>
          <div
            className="
							items-end justify-between
							flex
							max-[760px]:items-start max-[760px]:gap-4
							mb-8
						"
          >
            <div>
              <span
                className="
									uppercase
									block
									mb-2
									text-(--hc-color-accent) text-[0.72rem] font-[750] tracking-[0.18em]
								"
              >
                Coming to Heritage
              </span>
              <h2
                className="
									m-0
									font-(family-name:--hc-font-display) text-[clamp(2rem,4vw,3rem)] font-medium tracking-[-0.035em]
								"
              >
                Coming soon
              </h2>
            </div>
            <Link
              href="/coming-soon"
              className="
								hover:text-[#fff0bb]
								max-[760px]:pt-6
								text-(--hc-color-accent-strong) text-[0.92rem] font-semibold
							"
            >
              See release dates ↗
            </Link>
          </div>
          {isLoading ? (
            <MovieGridSkeleton count={4} home />
          ) : comingSoon.length ? (
            <div
              className="
								gap-5
								grid grid-cols-4
								max-[760px]:grid-cols-2 max-[480px]:gap-[0.8rem]
							"
            >
              {comingSoon.slice(0, 4).map((movie) => (
                <MovieCard key={movie.id} movie={movie} />
              ))}
            </div>
          ) : (
            <div
              className="
								p-[1.6rem]
								text-(--hc-color-muted)
								bg-(--hc-color-surface)
								rounded-(--hc-radius-md) border border-(--hc-color-border)
							"
            >
              Upcoming releases will appear here.
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
