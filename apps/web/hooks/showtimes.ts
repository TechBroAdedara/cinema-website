import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import type { ShowtimeSummary } from "@/lib/types";

export function useGetShowtimes(locationId?: string, movieId?: string) {
  const params = new URLSearchParams();
  if (locationId) params.set("locationId", locationId);
  if (movieId) params.set("movieId", movieId);

  const query = useQuery({
    queryKey: ["showtimes", locationId ?? "all", movieId ?? "all"],
    queryFn: () =>
      apiRequest<ShowtimeSummary[]>(`/public/showtimes?${params.toString()}`),
  });

  return {
    showtimes: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
  };
}
