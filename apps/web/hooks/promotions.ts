import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import type { PromotionSummary } from "@/lib/types";

export function useGetPromotions(locationId?: string) {
  const query = locationId
    ? `?locationId=${encodeURIComponent(locationId)}`
    : "";
  const result = useQuery({
    queryKey: ["promotions", locationId ?? "all"],
    queryFn: () => apiRequest<PromotionSummary[]>(`/public/promotions${query}`),
  });

  return {
    promotions: result.data ?? [],
    isLoading: result.isLoading,
    isError: result.isError,
    error: result.error,
  };
}
