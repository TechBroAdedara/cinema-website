import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import type { CmsPageSummary } from "@/lib/types";

export interface CmsNavPage {
  slug: string;
  title: string;
}

export function useGetCmsPages() {
  const query = useQuery({
    queryKey: ["cms-nav-pages"],
    queryFn: () => apiRequest<CmsNavPage[]>("/public/pages"),
  });

  return { pages: query.data ?? [], isLoading: query.isLoading };
}

export function useGetCmsPage(slug: string) {
  const query = useQuery({
    queryKey: ["cms-pages", slug],
    queryFn: () =>
      apiRequest<CmsPageSummary>(`/public/pages/${encodeURIComponent(slug)}`),
    enabled: Boolean(slug),
  });

  return {
    page: query.data ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
  };
}
