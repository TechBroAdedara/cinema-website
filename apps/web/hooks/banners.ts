import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import type { BannerSummary } from "@/lib/types";

export function useGetBanners(locationId?: string) {
  const query = locationId
    ? `?locationId=${encodeURIComponent(locationId)}`
    : "";
  const result = useQuery({
    queryKey: ["banners", locationId ?? "all"],
    queryFn: () => apiRequest<BannerSummary[]>(`/public/banners${query}`),
  });

  return {
    banners: result.data ?? [],
    isLoading: result.isLoading,
    isError: result.isError,
    error: result.error,
  };
}
