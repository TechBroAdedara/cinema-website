"use client";

import { MovieCatalogue } from "@/components/movie-catalogue";
import { MovieCatalogueSkeleton } from "@/components/skeletons";
import { useGetMovies } from "@/hooks/movies";

const content = {
  all: {
    eyebrow: "Stories on the big screen",
    title: "Find your next favourite.",
    description:
      "Search the latest releases and upcoming films across Heritage Cinema.",
  },
  now: {
    eyebrow: "On the screen now",
    title: "Now showing",
    description:
      "Choose a film, then pick a time at your favourite Heritage cinema.",
  },
  soon: {
    eyebrow: "Save the date",
    title: "Coming soon",
    description: "Get a first look at the stories arriving at Heritage Cinema.",
  },
} as const;

export function MovieListingPage({ kind }: { kind: keyof typeof content }) {
  const { movies, isLoading, isError } = useGetMovies();
  const page = content[kind];

  return (
    <main className="hc-container page-content">
      <div className="page-intro">
        <span className="eyebrow">{page.eyebrow}</span>
        <h1>{page.title}</h1>
        <p>{page.description}</p>
      </div>
      {isLoading ? (
        <MovieCatalogueSkeleton />
      ) : isError ? (
        <div className="empty-state">
          Movies are temporarily unavailable. Please try again.
        </div>
      ) : (
        <MovieCatalogue
          movies={movies}
          initialStatus={
            kind === "now"
              ? "NOW_SHOWING"
              : kind === "soon"
                ? "COMING_SOON"
                : "ALL"
          }
        />
      )}
    </main>
  );
}
