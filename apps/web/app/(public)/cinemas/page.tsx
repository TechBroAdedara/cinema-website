import Link from 'next/link';
import { apiRequest } from '@/lib/api';
import type { CinemaLocation } from '@/lib/types';

export default async function CinemasPage() {
  let locations: CinemaLocation[] = [];
  try { locations = await apiRequest<CinemaLocation[]>('/public/locations'); } catch { /* Render the empty state. */ }
  return <main className="hc-container page-content"><div className="page-intro"><span className="eyebrow">Heritage Cinema, close to home</span><h1>Our locations.</h1><p>Choose a Heritage Cinema location to see what’s playing and plan your visit.</p></div>
    {locations.length ? <div className="location-grid">{locations.map((location) => <article className="location-card" key={location.id}><span className="eyebrow">{location.state}</span><h2>{location.name}</h2><p>{location.streetAddress}<br />{location.city}, {location.state}</p><div className="location-card__actions"><Link className="hc-button hc-button--primary" href={`/cinemas/${location.branchCode}`}>View location</Link><a className="text-link" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(location.latitude && location.longitude ? `${location.latitude},${location.longitude}` : `${location.streetAddress}, ${location.city}, ${location.state}`)}`} target="_blank" rel="noreferrer">Directions ↗</a></div></article>)}</div> : <div className="empty-state">Heritage Cinema locations are currently unavailable.</div>}
  </main>;
}
