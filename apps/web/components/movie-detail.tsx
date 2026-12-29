"use client";

import Link from "next/link";
import { ShowtimeList } from "@/components/showtime-list";
import { MovieDetailSkeleton } from "@/components/skeletons";
import { useGetMovie } from "@/hooks/movies";
import type { MovieSummary } from "@/lib/types";

export function MovieDetailView({
  movie,
  preview = false,
}: {
  movie: MovieSummary;
  preview?: boolean;
}) {
  return (
    <main>
      <section
        style={
          movie.backdropUrl
            ? {
                backgroundImage: `linear-gradient(90deg, rgba(8,9,12,.97), rgba(8,9,12,.66) 58%, rgba(8,9,12,.26)), url("${movie.backdropUrl}")`,
              }
            : undefined
        }
        className="movie-hero"
      >
        <div className="hc-container movie-hero__content">
          <Link href="/movies" className="back-link">
            ← All films
          </Link>
          <span className="eyebrow">
            {movie.status === "NOW_SHOWING" ? "Now showing" : "Coming soon"}
          </span>
          <h1>{movie.title}</h1>
          <div className="movie-meta">
            <span>
              {movie.durationMinutes > 0 ? `${movie.durationMinutes} min` : "Runtime TBC"}
            </span>
            {movie.ageClassification ? (
              <span>{movie.ageClassification}</span>
            ) : null}
            <span>{movie.language}</span>
            {movie.releaseDate ? (
              <span>
                {new Intl.DateTimeFormat("en-NG", {
                  dateStyle: "medium",
                  timeZone: "UTC",
                }).format(new Date(movie.releaseDate))}
              </span>
            ) : null}
          </div>
          <div className="movie-genres">
            {movie.genres.map((item) => (
              <span key={item.genre.id}>{item.genre.name}</span>
            ))}
          </div>
        </div>
        {movie.posterUrl ? (
          <img
            src={movie.posterUrl}
            alt={`${movie.title} poster`}
            className="movie-hero__poster"
          />
        ) : null}
      </section>
      <section className="hc-container movie-detail-layout">
        <div className="movie-story">
          <span className="eyebrow">The story</span>
          <h2>About the film</h2>
          <p>{movie.synopsis}</p>
          {movie.director ? (
            <p>
              <strong>Director</strong>
              <br />
              {movie.director}
            </p>
          ) : null}
          {movie.cast.length ? (
            <p>
              <strong>Starring</strong>
              <br />
              {movie.cast.join(", ")}
            </p>
          ) : null}
          {movie.trailerUrl ? (
            <a
              href={movie.trailerUrl}
              target="_blank"
              rel="noreferrer"
              className="text-link"
            >
              Watch trailer ↗
            </a>
          ) : null}
        </div>
        <div className="screening-panel">
          <span className="eyebrow">Find a session</span>
          <h2>Choose a time</h2>
          {preview ? (
            <div className="empty-state movie-preview-showtimes">
              <strong>
                {movie.status === "NOW_SHOWING" || movie.status === "COMING_SOON"
                  ? "Showtimes appear here once scheduled"
                  : "Showtimes are not visible to guests yet"}
              </strong>
              <p>
                {movie.status === "NOW_SHOWING" || movie.status === "COMING_SOON"
                  ? "Guests see available dates, screening times and booking buttons for this film here once sessions have been scheduled."
                  : "Guests can browse showtimes and book tickets once this film is set to Now showing or Coming soon and sessions have been scheduled."}
              </p>
            </div>
          ) : (
            <ShowtimeList movieId={movie.id} />
          )}
        </div>
      </section>
    </main>
  );
}

export function MovieDetail({ slug }: { slug: string }) {
  const { movie, isLoading, isError } = useGetMovie(slug);
  if (isLoading) return <MovieDetailSkeleton />;
  if (isError || !movie)
    return (
      <main className="hc-container page-content">
        <div className="empty-state">
          This movie could not be found.
          <p>
            <Link href="/movies">Browse movies</Link>
          </p>
        </div>
      </main>
    );

  return <MovieDetailView movie={movie} />;
}
