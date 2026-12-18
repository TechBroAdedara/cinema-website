'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import type { PromotionSummary } from '@/lib/types';
import { useCinemaLocation } from './location-context';

export function OfferList() {
  const { selectedLocation } = useCinemaLocation();
  const [offers, setOffers] = useState<PromotionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!selectedLocation) { setLoading(false); return; }
    let active = true;
    setLoading(true);
    apiRequest<PromotionSummary[]>(`/public/promotions?locationId=${encodeURIComponent(selectedLocation.id)}`)
      .then((items) => { if (active) setOffers(items); })
      .catch(() => { if (active) setOffers([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [selectedLocation]);
  if (loading) return <div className="empty-state">Finding current offers…</div>;
  if (!offers.length) return <div className="empty-state">There are no active offers at {selectedLocation?.name ?? 'this cinema'} right now. Check back for something special.</div>;
  return <div className="offer-grid">{offers.map((offer) => <article className="offer-card" key={offer.id}><span className="offer-card__mark">HC</span><span className="eyebrow">Limited time</span><h2>{offer.name}</h2><p>{offer.type === 'PERCENTAGE' ? `${(offer.value / 100).toLocaleString('en-NG')}% off` : `${new Intl.NumberFormat('en-NG', { style: 'currency', currency: offer.currency }).format(offer.value / 100)} off`} {offer.minimumAmountMinor ? ` · minimum spend ${new Intl.NumberFormat('en-NG', { style: 'currency', currency: offer.currency }).format(offer.minimumAmountMinor / 100)}` : ''}</p><small>Valid through {new Intl.DateTimeFormat('en-NG', { dateStyle: 'long', timeZone: selectedLocation?.timezone ?? 'Africa/Lagos' }).format(new Date(offer.endsAt))}</small></article>)}</div>;
}
