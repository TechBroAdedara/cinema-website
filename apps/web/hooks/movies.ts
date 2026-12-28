import { apiRequest } from "@/lib/api";
import type { MovieSummary } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";

async function getContent<T>(path: string): Promise<T[]> {
  return apiRequest<T[]>(path);
}

export function useGetFeaturedMovies() {
  const query = useQuery({
    queryKey: ["featured-movies"],
    queryFn: () => getContent<MovieSummary>("/public/movies/featured"),
  });

  return {
    featuredMovies: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
  };
}

export function useGetMovies() {
  const query = useQuery({
    queryKey: ["movies"],
    queryFn: () => getContent<MovieSummary>("/public/movies"),
  });

  return {
    movies: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
  };
}

export function useGetMovie(slug: string) {
  const query = useQuery({
    queryKey: ["movies", slug],
    queryFn: () =>
      apiRequest<MovieSummary>(`/public/movies/${encodeURIComponent(slug)}`),
    enabled: Boolean(slug),
  });

  return {
    movie: query.data ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
  };
}
