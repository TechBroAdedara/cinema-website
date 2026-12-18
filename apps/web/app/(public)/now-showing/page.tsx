import { MovieCatalogue } from '@/components/movie-catalogue';
import { apiRequest } from '@/lib/api';
import type { MovieSummary } from '@/lib/types';

export default async function NowShowingPage() {
  let movies: MovieSummary[] = [];
  try { movies = await apiRequest<MovieSummary[]>('/public/movies'); } catch { /* Empty state handles an unavailable API. */ }
  return <main className="hc-container page-content"><div className="page-intro"><span className="eyebrow">On the screen now</span><h1>Now showing</h1><p>Choose a film, then pick a time at your favourite Heritage cinema.</p></div><MovieCatalogue movies={movies} initialStatus="NOW_SHOWING" /></main>;
}
