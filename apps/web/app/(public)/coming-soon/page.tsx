import { MovieCatalogue } from '@/components/movie-catalogue';
import { apiRequest } from '@/lib/api';
import type { MovieSummary } from '@/lib/types';

export default async function ComingSoonPage() {
  let movies: MovieSummary[] = [];
  try { movies = await apiRequest<MovieSummary[]>('/public/movies'); } catch { /* Empty state handles an unavailable API. */ }
  return <main className="hc-container page-content"><div className="page-intro"><span className="eyebrow">Save the date</span><h1>Coming soon</h1><p>Get a first look at the stories arriving at Heritage Cinema.</p></div><MovieCatalogue movies={movies} initialStatus="COMING_SOON" /></main>;
}
