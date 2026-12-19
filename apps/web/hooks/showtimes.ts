import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';
import type { ShowtimeSummary } from '@/lib/types';

export interface SeatMapResponse {
  showtime: { id: string; startsAt: string; endsAt: string; status: string };
  seats: Array<{
    id: string;
    state: 'AVAILABLE' | 'HELD' | 'SOLD' | 'BLOCKED';
    seat: {
      identifier: string;
      rowLabel: string;
      seatNumber: string;
      category: string;
      isWheelchair: boolean;
    };
  }>;
}

export function useGetShowtimes(locationId?: string, movieId?: string) {
  const params = new URLSearchParams();
  if (locationId) params.set('locationId', locationId);
  if (movieId) params.set('movieId', movieId);

  const query = useQuery({
    queryKey: ['showtimes', locationId, movieId],
    queryFn: () => apiRequest<ShowtimeSummary[]>(`/public/showtimes?${params.toString()}`),
    enabled: Boolean(locationId),
  });

  return {
    showtimes: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
  };
}

export function useGetShowtimeSeats(showtimeId: string) {
  const query = useQuery({
    queryKey: ['showtime-seats', showtimeId],
    queryFn: () => apiRequest<SeatMapResponse>(`/public/showtimes/${encodeURIComponent(showtimeId)}/seats`),
    enabled: Boolean(showtimeId),
  });

  return {
    seatMap: query.data ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
  };
}
