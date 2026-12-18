import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ShowtimeList } from '@/components/showtime-list';
import { apiRequest } from '@/lib/api';
import type { MovieSummary } from '@/lib/types';

async function getMovie(slug: string) {
  try { return await apiRequest<MovieSummary>(`/public/movies/${encodeURIComponent(slug)}`); } catch { return null; }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const movie = await getMovie(slug);
  return movie ? { title: `${movie.title} | Heritage Cinema`, description: movie.synopsis.slice(0, 155) } : {};
}

export default async function MovieDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const movie = await getMovie(slug);
  if (!movie) notFound();
  return <main>
    <section className="movie-hero" style={movie.backdropUrl ? { backgroundImage: `linear-gradient(90deg, rgba(8,9,12,.97), rgba(8,9,12,.66) 58%, rgba(8,9,12,.26)), url("${movie.backdropUrl}")` } : undefined}>
      <div className="hc-container movie-hero__content"><Link className="back-link" href="/movies">← All films</Link><span className="eyebrow">{movie.status === 'NOW_SHOWING' ? 'Now showing' : 'Coming soon'}</span><h1>{movie.title}</h1><div className="movie-meta"><span>{movie.durationMinutes} min</span>{movie.ageClassification ? <span>{movie.ageClassification}</span> : null}<span>{movie.language}</span>{movie.releaseDate ? <span>{new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(movie.releaseDate))}</span> : null}</div><div className="movie-genres">{movie.genres.map((item) => <span key={item.genre.id}>{item.genre.name}</span>)}</div></div>
      {movie.posterUrl ? <img className="movie-hero__poster" src={movie.posterUrl} alt={`${movie.title} poster`} /> : null}
    </section>
    <section className="hc-container movie-detail-layout"><div className="movie-story"><span className="eyebrow">The story</span><h2>About the film</h2><p>{movie.synopsis}</p>{movie.director ? <p><strong>Director</strong><br />{movie.director}</p> : null}{movie.cast.length ? <p><strong>Starring</strong><br />{movie.cast.join(', ')}</p> : null}{movie.trailerUrl ? <a className="text-link" href={movie.trailerUrl} target="_blank" rel="noreferrer">Watch trailer ↗</a> : null}</div><div className="screening-panel"><span className="eyebrow">Find a session</span><h2>Choose a time</h2><ShowtimeList movieId={movie.id} /></div></section>
  </main>;
}
