import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";

export type ConcessionCategory = "POPCORN" | "DRINK" | "SNACK" | "COMBO" | "OTHER";

export interface ConcessionItem {
  id: string;
  locationId: string;
  sku: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  category: ConcessionCategory;
  amountMinor: number;
  currency: string;
  isAvailable: boolean;
  stockLimit?: number | null;
}

export function useGetConcessions(locationId?: string) {
  return useQuery({
    queryKey: ["concessions", locationId],
    queryFn: () =>
      apiRequest<ConcessionItem[]>(
        `/public/locations/${encodeURIComponent(locationId!)}/concessions`,
      ),
    enabled: Boolean(locationId),
  });
}
