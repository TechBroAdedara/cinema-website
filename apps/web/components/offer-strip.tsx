'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import type { PromotionSummary } from '@/lib/types';
import { useCinemaLocation } from './location-context';

export function OfferStrip() {
  const { selectedLocation } = useCinemaLocation();
  const [count, setCount] = useState(0);
  useEffect(() => {
    let active = true;
    apiRequest<PromotionSummary[]>(`/public/promotions${selectedLocation ? `?locationId=${encodeURIComponent(selectedLocation.id)}` : ''}`)
      .then((offers) => { if (active) setCount(offers.length); })
      .catch(() => { if (active) setCount(0); });
    return () => { active = false; };
  }, [selectedLocation]);
  if (!count) return null;
  return <section className="offer-strip"><div className="hc-container offer-strip__inner"><div><span className="eyebrow">A little something extra</span><h2>Make your next visit special.</h2><p>Explore current offers at Heritage Cinema.</p></div><Link className="hc-button hc-button--secondary" href="/offers">View offers <span aria-hidden="true">↗</span></Link><div className="offer-count">{String(count).padStart(2, '0')} <small>offers to explore</small></div></div></section>;
}
