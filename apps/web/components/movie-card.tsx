import Link from "next/link";
import type { MovieSummary } from "@/lib/types";

export function MovieCard({ movie }: { movie: MovieSummary }) {
  return (
    <article className="movie-card">
      <Link
        className="movie-card__poster"
        href={`/movies/${movie.slug}`}
        aria-label={`View ${movie.title}`}
      >
        {movie.posterUrl ? (
          <img
            src={movie.posterUrl}
            alt={`${movie.title} poster`}
            loading="lazy"
          />
        ) : (
          <span>{movie.title}</span>
        )}
        <span className="movie-card__badge">
          {movie.status === "NOW_SHOWING" ? "Now showing" : "Coming soon"}
        </span>
      </Link>
      <div className="movie-card__details">
        <div>
          <h3>
            <Link href={`/movies/${movie.slug}`}>{movie.title}</Link>
          </h3>
          <p>
            {movie.durationMinutes > 0 ? `${movie.durationMinutes} min` : "Runtime TBC"}
            {movie.ageClassification ? ` · ${movie.ageClassification}` : ""}
          </p>
        </div>
        <Link
          className="movie-card__arrow"
          href={`/movies/${movie.slug}`}
          aria-label={`Book ${movie.title}`}
        >
          ↗
        </Link>
      </div>
      {movie.genres.length ? (
        <p className="movie-card__genres">
          {movie.genres.map((item) => item.genre.name).join(" · ")}
        </p>
      ) : null}
    </article>
  );
}
