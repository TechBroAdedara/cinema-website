import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';
import type { CinemaLocation } from '@/lib/types';

export function useGetLocations() {
  const query = useQuery({
    queryKey: ['locations'],
    queryFn: () => apiRequest<CinemaLocation[]>('/public/locations'),
  });

  return {
    locations: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
  };
}
