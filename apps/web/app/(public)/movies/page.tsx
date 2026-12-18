import { MovieCatalogue } from '@/components/movie-catalogue';
import { apiRequest } from '@/lib/api';
import type { MovieSummary } from '@/lib/types';

export default async function MoviesPage() {
  let movies: MovieSummary[] = [];
  try { movies = await apiRequest<MovieSummary[]>('/public/movies'); } catch { /* Empty state handles an unavailable API. */ }
  return <main className="hc-container page-content"><div className="page-intro"><span className="eyebrow">Stories on the big screen</span><h1>Find your next favourite.</h1><p>Search the latest releases and upcoming films across Heritage Cinema.</p></div><MovieCatalogue movies={movies} /></main>;
}
