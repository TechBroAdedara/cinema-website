'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import type { BannerSummary } from '@/lib/types';
import { useCinemaLocation } from './location-context';

export function HeroBanner() {
  const { selectedLocation } = useCinemaLocation();
  const [banner, setBanner] = useState<BannerSummary | null>(null);
  useEffect(() => {
    let active = true;
    apiRequest<BannerSummary[]>(`/public/banners${selectedLocation ? `?locationId=${encodeURIComponent(selectedLocation.id)}` : ''}`)
      .then((items) => { if (active) setBanner(items[0] ?? null); })
      .catch(() => { if (active) setBanner(null); });
    return () => { active = false; };
  }, [selectedLocation]);
  return <section className="hero-banner" style={banner ? { backgroundImage: `linear-gradient(90deg, rgba(8,9,12,.94), rgba(8,9,12,.54) 55%, rgba(8,9,12,.12)), url("${banner.desktopImageUrl}")` } : undefined}>
    <div className="hc-container hero-banner__content">
      <span className="eyebrow">The big screen feels like home</span>
      <h1>{banner?.title ?? 'Your next great night starts here.'}</h1>
      <p>Find a story worth sharing, choose your Heritage Cinema location, and settle in.</p>
      <div className="hero-actions"><Link className="hc-button hc-button--primary" href={banner?.linkUrl ?? '/movies'}>Explore movies <span aria-hidden="true">↗</span></Link><Link className="text-link" href="/cinemas">Our locations</Link></div>
    </div>
    {banner?.mobileImageUrl ? <img className="hero-banner__mobile" src={banner.mobileImageUrl} alt="" /> : null}
    <div className="hero-index">01 <span>/</span> 03</div>
  </section>;
}
