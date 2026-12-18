'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import type { ShowtimeSummary } from '@/lib/types';
import { useCinemaLocation } from './location-context';

function formatTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat('en-NG', { hour: 'numeric', minute: '2-digit', timeZone: timezone }).format(new Date(value));
}

export function ShowtimeList({ movieId, locationId }: { movieId?: string; locationId?: string }) {
  const { locations, selectedLocation, setSelectedLocationId } = useCinemaLocation();
  const activeLocation = (locationId ? locations.find((location) => location.id === locationId) : null) ?? selectedLocation;
  const [showtimes, setShowtimes] = useState<ShowtimeSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (locationId) setSelectedLocationId(locationId);
  }, [locationId, setSelectedLocationId]);

  useEffect(() => {
    if (!activeLocation) { setShowtimes([]); return; }
    let active = true;
    setLoading(true);
    setError('');
    apiRequest<ShowtimeSummary[]>(`/public/showtimes?locationId=${encodeURIComponent(activeLocation.id)}${movieId ? `&movieId=${encodeURIComponent(movieId)}` : ''}`)
      .then((items) => { if (active) setShowtimes(items.filter((item) => item.availableSeats > 0)); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Showtimes could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [movieId, activeLocation, locationId, setSelectedLocationId]);

  if (!activeLocation) return <p className="muted">Choose a cinema to see showtimes.</p>;
  if (loading) return <p className="muted">Loading showtimes for {activeLocation.name}…</p>;
  if (error) return <p className="inline-error">{error}</p>;
  if (!showtimes.length) return <div className="empty-state"><strong>No available showtimes</strong><p>There are no scheduled screenings with seats available at {activeLocation.name} right now.</p><Link href="/cinemas">View other Heritage locations</Link></div>;

  return <div className="showtime-grid">
    {showtimes.map((showtime) => (
      <Link className="showtime-option" key={showtime.id} href={`/checkout?showtimeId=${encodeURIComponent(showtime.id)}`}>
        <strong>{movieId ? formatTime(showtime.startsAt, activeLocation.timezone) : showtime.movie.title}</strong>
        {!movieId ? <span>{formatTime(showtime.startsAt, activeLocation.timezone)} · {new Intl.DateTimeFormat('en-NG', { weekday: 'short', month: 'short', day: 'numeric', timeZone: activeLocation.timezone }).format(new Date(showtime.startsAt))}</span> : null}
        <span>{showtime.screen.name}</span>
        <small>{showtime.availableSeats} seats · from {new Intl.NumberFormat('en-NG', { style: 'currency', currency: showtime.location.currency }).format(Math.min(...showtime.prices.map((price) => price.amountMinor)) / 100)}</small>
        <span className="hc-button hc-button--primary">{movieId ? 'Select time' : 'Choose seats'}</span>
      </Link>
    ))}
  </div>;
}
