"use client";

import { useState, type MouseEvent } from "react";
import type { MovieSummary } from "@/lib/types";
import { MovieCard } from "./movie-card";
import { MovieDetailView } from "./movie-detail";
import HeroBanner from "./hero-banner";

type Surface = "page" | "card" | "hero";
type Viewport = "desktop" | "mobile";

const STATUS_NOTICES: Record<
  MovieSummary["status"],
  { tone: "warning" | "live"; title: string; body: string }
> = {
  DRAFT: {
    tone: "warning",
    title: "Hidden from guests (Draft)",
    body: "Draft films do not appear in public listings or at their public page URL. This preview shows how the film will look once its status is Now showing or Coming soon.",
  },
  ARCHIVED: {
    tone: "warning",
    title: "Hidden from guests (Archived)",
    body: "Archived films are removed from public listings and their public page URL no longer resolves. This preview is shown for reference only.",
  },
  NOW_SHOWING: {
    tone: "live",
    title: "Publicly visible as Now showing",
    body: "Appears in the Movies and Now Showing grids with a 'Now showing' badge. Screening times and booking buttons appear once showtimes are scheduled.",
  },
  COMING_SOON: {
    tone: "live",
    title: "Publicly visible as Coming soon",
    body: "Appears in Movies, Coming Soon, and the homepage Coming Soon section with a 'Coming soon' badge.",
  },
};

function blockPreviewNavigation(event: MouseEvent<HTMLDivElement>) {
  const target = event.target as HTMLElement | null;
  if (target?.closest("a")) {
    event.preventDefault();
  }
}

export function AdminMoviePreview({
  movie,
  liveHref,
  neighbours,
}: {
  movie: MovieSummary;
  liveHref: string | null;
  neighbours: MovieSummary[];
}) {
  const [surface, setSurface] = useState<Surface>("page");
  const [viewport, setViewport] = useState<Viewport>("desktop");
  const notice = STATUS_NOTICES[movie.status] ?? STATUS_NOTICES.DRAFT;
  const previewNeighbours = neighbours
    .filter(
      (item) =>
        item.id !== movie.id &&
        (item.status === "NOW_SHOWING" || item.status === "COMING_SOON"),
    )
    .slice(0, 3);

  return (
    <div className="movie-preview">
      <div className="movie-preview__toolbar">
        <div className="movie-preview__title-row">
          <h3>Public website preview</h3>
          <span className="movie-preview__live-pill">Live preview</span>
        </div>
        <div className="movie-preview__controls">
          <div
            className="movie-preview__segmented"
            role="group"
            aria-label="Preview placement"
          >
            {(
              [
                ["page", "Movie page"],
                ["card", "Listing card"],
                ["hero", "Home hero"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={surface === value}
                onClick={() => setSurface(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <div
            className="movie-preview__segmented movie-preview__segmented--compact"
            role="group"
            aria-label="Preview screen size"
          >
            {(
              [
                ["desktop", "Desktop"],
                ["mobile", "Mobile"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={viewport === value}
                onClick={() => setViewport(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div
        className={`movie-preview__notice movie-preview__notice--${notice.tone}`}
        role="note"
      >
        <strong>{notice.title}</strong>
        <p>{notice.body}</p>
      </div>

      <div className="movie-preview__url-bar">
        <span>
          Public address: <code>/movies/{movie.slug || "…"}</code>
        </span>
        {liveHref ? (
          <a href={liveHref} target="_blank" rel="noreferrer">
            Open saved live page ↗
          </a>
        ) : null}
      </div>

      <div className="movie-preview__viewport">
        <div
          className={`movie-preview-canvas${
            viewport === "mobile" ? " movie-preview-canvas--mobile" : ""
          }`}
          onClickCapture={blockPreviewNavigation}
        >
          {surface === "page" ? (
            <MovieDetailView movie={movie} preview />
          ) : surface === "card" ? (
            <div className="movie-preview-listing">
              <div className="movie-preview-listing__intro">
                <span className="eyebrow">Stories on the big screen</span>
                <h4>Find your next favourite.</h4>
                <p>
                  {movie.status === "NOW_SHOWING"
                    ? "Preview in the public movies grid (Now showing filter)."
                    : movie.status === "COMING_SOON"
                      ? "Preview in the public movies grid (Coming soon filter)."
                      : "Layout preview only — films with this status are not listed publicly."}
                </p>
              </div>
              <div className="movie-grid">
                <div className="movie-preview-card-highlight">
                  <MovieCard movie={movie} />
                </div>
                {previewNeighbours.map((other) => (
                  <MovieCard key={other.id} movie={other} />
                ))}
              </div>
              <p className="movie-preview-listing__caption">
                Your movie has a dashed outline.{" "}
                {previewNeighbours.length
                  ? "The surrounding cards are other published films shown for comparison."
                  : "Once other films are published, they will sit alongside this card in the four-column grid."}
              </p>
            </div>
          ) : (
            <>
              <HeroBanner movies={[movie]} banners={[]} />
              <p className="movie-preview-hero-caption">
                {movie.isFeatured &&
                (movie.status === "NOW_SHOWING" ||
                  movie.status === "COMING_SOON")
                  ? "Featured published films appear in the homepage hero slideshow. Uses the backdrop image (or poster when no backdrop is set)."
                  : "Layout preview only — homepage hero slides come from published films marked as Featured (falling back to published films when none are featured)."}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
