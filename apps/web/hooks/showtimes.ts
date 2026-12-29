import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import type { ShowtimeSummary } from "@/lib/types";

export function useGetShowtimes(locationId?: string, movieId?: string, range?: { from: string; to: string }, enabled = true) {
  const params = new URLSearchParams();
  if (locationId) params.set("locationId", locationId);
  if (movieId) params.set("movieId", movieId);
  if (range) { params.set("from", range.from); params.set("to", range.to); }

  const query = useQuery({
    queryKey: ["showtimes", locationId ?? "all", movieId ?? "all", range?.from, range?.to],
    queryFn: () =>
      apiRequest<ShowtimeSummary[]>(`/public/showtimes?${params.toString()}`),
    enabled,
  });

  return {
    showtimes: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}
