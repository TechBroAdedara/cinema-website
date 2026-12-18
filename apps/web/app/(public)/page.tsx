import Link from 'next/link';
import { HeroBanner } from '@/components/hero-banner';
import { MovieCard } from '@/components/movie-card';
import { OfferStrip } from '@/components/offer-strip';
import { apiRequest } from '@/lib/api';
import type { MovieSummary } from '@/lib/types';

async function getContent<T>(path: string): Promise<T[]> {
  try { return await apiRequest<T[]>(path); } catch { return []; }
}

export default async function HomePage() {
  const movies = await getContent<MovieSummary>('/public/movies');
  const nowShowing = movies.filter((movie) => movie.status === 'NOW_SHOWING');
  const comingSoon = movies.filter((movie) => movie.status === 'COMING_SOON');
  return <main>
    <HeroBanner />

    <section className="hc-container section-block">
      <div className="section-heading"><div><span className="eyebrow">On the screen now</span><h2>Now showing</h2></div><Link className="text-link" href="/now-showing">See all films ↗</Link></div>
      {nowShowing.length ? <div className="movie-grid">{nowShowing.slice(0, 4).map((movie) => <MovieCard key={movie.id} movie={movie} />)}</div> : <div className="empty-state">New screenings are on their way. Check back soon.</div>}
    </section>

    <OfferStrip />

    <section className="hc-container section-block section-block--last">
      <div className="section-heading"><div><span className="eyebrow">Coming to Heritage</span><h2>Coming soon</h2></div><Link className="text-link" href="/coming-soon">See release dates ↗</Link></div>
      {comingSoon.length ? <div className="movie-grid">{comingSoon.slice(0, 4).map((movie) => <MovieCard key={movie.id} movie={movie} />)}</div> : <div className="empty-state">Upcoming releases will appear here.</div>}
    </section>
  </main>;
}
