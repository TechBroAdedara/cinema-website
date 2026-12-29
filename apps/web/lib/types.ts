export interface GenreSummary {
  id: string;
  name: string;
  slug: string;
}

export interface MovieSummary {
  id: string;
  title: string;
  slug: string;
  synopsis: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  trailerUrl: string | null;
  durationMinutes: number;
  director: string | null;
  cast: string[];
  releaseDate: string | null;
  ageClassification: string | null;
  language: string;
  status: "DRAFT" | "COMING_SOON" | "NOW_SHOWING" | "ARCHIVED";
  isFeatured: boolean;
  genres: { genre: GenreSummary }[];
}

export interface CinemaLocation {
  id: string;
  name: string;
  branchCode: string;
  description: string | null;
  streetAddress: string;
  postalCode: string | null;
  city: string;
  state: string;
  country: string;
  phone: string;
  email: string;
  timezone: string;
  currency: string;
  operatingHours: Record<string, unknown>;
  latitude: number | string | null;
  longitude: number | string | null;
}

export interface ShowtimeSummary {
  id: string;
  startsAt: string;
  endsAt: string;
  availableSeats: number;
  availableTickets: number;
  movie: Pick<MovieSummary, "id" | "title" | "slug"> & { posterUrl?: string | null };
  location: Pick<
    CinemaLocation,
    "id" | "name" | "city" | "currency" | "timezone"
  >;
  screen: { name: string; number: number; type: string };
  prices: { seatCategory: string; amountMinor: number; currency: string }[];
}

export interface BannerSummary {
  id: string;
  title: string;
  desktopImageUrl: string;
  mobileImageUrl: string | null;
  linkUrl: string | null;
}

export interface PromotionSummary {
  id: string;
  name: string;
  type: "PERCENTAGE" | "FIXED";
  value: number;
  currency: string;
  startsAt: string;
  endsAt: string;
  minimumAmountMinor: number;
}

export interface CmsPageSummary {
  id: string;
  slug: string;
  title: string;
  body: unknown;
  seoTitle: string | null;
  seoDescription: string | null;
}
