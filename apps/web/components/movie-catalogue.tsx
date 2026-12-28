"use client";

import { useMemo, useState } from "react";
import type { MovieSummary } from "@/lib/types";
import { MovieCard } from "./movie-card";

export function MovieCatalogue({
  movies,
  initialStatus = "ALL",
}: {
  movies: MovieSummary[];
  initialStatus?: "ALL" | "NOW_SHOWING" | "COMING_SOON";
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState(initialStatus);
  const [genre, setGenre] = useState("ALL");
  const genres = Array.from(
    new Set(
      movies.flatMap((movie) => movie.genres.map((item) => item.genre.name)),
    ),
  ).sort();
  const filtered = useMemo(
    () =>
      movies.filter(
        (movie) =>
          (status === "ALL" || movie.status === status) &&
          (!genre ||
            genre === "ALL" ||
            movie.genres.some((item) => item.genre.name === genre)) &&
          (!query ||
            `${movie.title} ${movie.synopsis} ${movie.genres.map((item) => item.genre.name).join(" ")}`
              .toLowerCase()
              .includes(query.toLowerCase())),
      ),
    [movies, query, status, genre],
  );
  return (
    <>
      <div className="catalogue-tools">
        <label className="search-control">
          <span className="sr-only">Search movies</span>
          <span aria-hidden="true">⌕</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search films"
          />
        </label>
        <label className="filter-control">
          <span className="sr-only">Filter by release status</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as typeof status)}
          >
            <option value="ALL">All films</option>
            <option value="NOW_SHOWING">Now showing</option>
            <option value="COMING_SOON">Coming soon</option>
          </select>
        </label>
        <label className="filter-control">
          <span className="sr-only">Filter by genre</span>
          <select
            value={genre}
            onChange={(event) => setGenre(event.target.value)}
          >
            <option value="ALL">All genres</option>
            {genres.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="results-count">
        {filtered.length} {filtered.length === 1 ? "film" : "films"}
      </p>
      {filtered.length ? (
        <div className="movie-grid">
          {filtered.map((movie) => (
            <MovieCard key={movie.id} movie={movie} />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          No films match those filters. Try another search.
        </div>
      )}
    </>
  );
}
