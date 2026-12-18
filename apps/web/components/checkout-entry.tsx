'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '@/lib/api';
import type { ShowtimeSummary } from '@/lib/types';
import { useCinemaLocation } from './location-context';

interface SeatMapResponse {
  showtime: { id: string; startsAt: string; endsAt: string; status: string };
  seats: Array<{
    id: string;
    state: 'AVAILABLE' | 'HELD' | 'SOLD' | 'BLOCKED';
    seat: {
      identifier: string;
      rowLabel: string;
      seatNumber: string;
      category: string;
      isWheelchair: boolean;
    };
  }>;
}

interface HoldResponse {
  id: string;
  expiresAt: string;
  guestToken?: string;
}

interface BookingResponse {
  reference: string;
  status: string;
  subtotalMinor: number;
  discountMinor: number;
  feeMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: string;
  expiresAt: string;
}

function money(amountMinor: number, currency: string) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency }).format(amountMinor / 100);
}

export function CheckoutEntry({ showtimeId }: { showtimeId: string }) {
  const { selectedLocation } = useCinemaLocation();
  const [showtime, setShowtime] = useState<ShowtimeSummary | null>(null);
  const [seatMap, setSeatMap] = useState<SeatMapResponse | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [hold, setHold] = useState<HoldResponse | null>(null);
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selectedLocation) { setLoading(false); return; }
    let active = true;
    setLoading(true);
    Promise.all([
      apiRequest<ShowtimeSummary[]>(`/public/showtimes?locationId=${encodeURIComponent(selectedLocation.id)}`),
      apiRequest<SeatMapResponse>(`/public/showtimes/${encodeURIComponent(showtimeId)}/seats`),
    ])
      .then(([items, map]) => {
        if (!active) return;
        setShowtime(items.find((item) => item.id === showtimeId && item.availableSeats > 0) ?? null);
        setSeatMap(map);
      })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Screening could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [selectedLocation, showtimeId]);

  useEffect(() => {
    if (!hold || booking) return;
    const tick = () => setSecondsLeft(Math.max(0, Math.ceil((new Date(hold.expiresAt).getTime() - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [hold, booking]);

  const rows = useMemo(() => {
    const grouped = new Map<string, SeatMapResponse['seats']>();
    for (const seat of seatMap?.seats ?? []) grouped.set(seat.seat.rowLabel, [...(grouped.get(seat.seat.rowLabel) ?? []), seat]);
    return [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
  }, [seatMap]);

  const selectedTotal = useMemo(() => {
    if (!showtime || !seatMap) return 0;
    const prices = new Map(showtime.prices.map((price) => [price.seatCategory, price.amountMinor]));
    return seatMap.seats.filter((seat) => selectedSeats.includes(seat.id)).reduce((sum, seat) => sum + (prices.get(seat.seat.category) ?? 0), 0);
  }, [seatMap, selectedSeats, showtime]);

  function toggleSeat(id: string) {
    setSelectedSeats((current) => current.includes(id) ? current.filter((seatId) => seatId !== id) : current.length >= 10 ? current : [...current, id]);
  }

  async function reserveSeats() {
    setBusy(true); setError('');
    try {
      const reservation = await apiRequest<HoldResponse>(`/public/showtimes/${encodeURIComponent(showtimeId)}/seat-holds`, {
        method: 'POST', body: JSON.stringify({ screeningSeatIds: selectedSeats }),
      });
      setHold(reservation);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Seats could not be reserved. Refresh and try again.'); }
    finally { setBusy(false); }
  }

  async function placeBooking(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hold) return;
    const form = new FormData(event.currentTarget);
    setBusy(true); setError('');
    const idempotencyKey = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    try {
      const created = await apiRequest<BookingResponse>('/public/bookings', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          holdId: hold.id,
          guestToken: hold.guestToken,
          email: form.get('email'),
          firstName: form.get('firstName'),
          lastName: form.get('lastName'),
          phone: form.get('phone') || undefined,
          promotionCode: form.get('promotionCode') || undefined,
        }),
      });
      setBooking(created);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Booking could not be created.'); }
    finally { setBusy(false); }
  }

  if (loading) return <div className="empty-state">Loading the seat map…</div>;
  if (!showtime || !seatMap) return <div className="empty-state"><strong>This screening is no longer available.</strong><p>{error || 'Choose another current showtime to continue.'}</p><Link href="/movies">Browse movies</Link></div>;

  const startsAt = new Intl.DateTimeFormat('en-NG', { dateStyle: 'full', timeStyle: 'short', timeZone: showtime.location.timezone }).format(new Date(showtime.startsAt));
  if (booking) return <section className="booking-confirmation"><span className="eyebrow">Booking held</span><h2>Your seats are reserved.</h2><p>Reference <strong>{booking.reference}</strong></p><p>{showtime.movie.title} · {startsAt}</p><p>{booking.status === 'PENDING_PAYMENT' ? 'Payment checkout will be available in the next release.' : `Status: ${booking.status}`}</p><div className="booking-confirmation__total"><span>Total</span><strong>{money(booking.totalMinor, booking.currency)}</strong></div><Link className="hc-button hc-button--primary" href="/movies">Continue browsing</Link></section>;

  return <div className="checkout-layout checkout-layout--booking">
    <section className="checkout-summary">
      <span className="eyebrow">Your screening</span><h2>{showtime.movie.title}</h2>
      <p>{showtime.location.name} · {showtime.screen.name}</p><p>{startsAt}</p>
      {hold ? <div className={`hold-clock${secondsLeft === 0 ? ' hold-clock--expired' : ''}`}>{secondsLeft > 0 ? `Seats held for ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}` : 'Your seat hold has expired. Refresh to choose seats again.'}</div> : null}
      <Link className="text-link" href={`/movies/${showtime.movie.slug}`}>Change screening ↗</Link>
    </section>

    {!hold ? <section className="checkout-choice seat-picker">
      <div className="seat-picker__heading"><div><span className="eyebrow">Choose your seats</span><h2>Pick up to 10 seats</h2></div><span>{selectedSeats.length} selected</span></div>
      <div className="seat-legend"><span><i className="seat-dot seat-dot--available" />Available</span><span><i className="seat-dot seat-dot--selected" />Selected</span><span><i className="seat-dot seat-dot--unavailable" />Unavailable</span></div>
      <div className="cinema-screen">SCREEN</div>
      <div className="seat-map" aria-label="Screening seat map">
        {rows.map(([rowLabel, rowSeats]) => <div className="seat-row" key={rowLabel}><span className="seat-row__label">{rowLabel}</span>{rowSeats.map((item) => {
          const isSelected = selectedSeats.includes(item.id);
          const available = item.state === 'AVAILABLE';
          return <button
            className={`seat-button${isSelected ? ' seat-button--selected' : ''}${available ? '' : ' seat-button--unavailable'}`}
            key={item.id} type="button" disabled={!available}
            aria-label={`${item.seat.rowLabel}${item.seat.seatNumber}, ${item.seat.category}, ${available ? (isSelected ? 'selected' : 'available') : item.state.toLowerCase()}`}
            aria-pressed={isSelected} onClick={() => toggleSeat(item.id)}
          >{item.seat.seatNumber}</button>;
        })}</div>)}
      </div>
      <div className="seat-picker__footer"><div><span>Selected seats</span><strong>{money(selectedTotal, showtime.location.currency)}</strong></div><button className="hc-button hc-button--primary" type="button" disabled={!selectedSeats.length || busy} onClick={() => void reserveSeats()}>{busy ? 'Holding seats…' : 'Hold seats & continue'}</button></div>
      {error ? <p className="inline-error">{error}</p> : null}
    </section> : <section className="checkout-choice booking-details">
      <span className="eyebrow">Your details</span><h2>Where should we send your booking?</h2>
      <p>Your selected seats are held while you complete the booking.</p>
      <div className="booking-seat-summary">{seatMap.seats.filter((seat) => hold && selectedSeats.includes(seat.id)).map((seat) => `${seat.seat.rowLabel}${seat.seat.seatNumber}`).join(' · ') || `${selectedSeats.length} seat${selectedSeats.length === 1 ? '' : 's'} selected`} · {money(selectedTotal, showtime.location.currency)}</div>
      <form className="guest-form" onSubmit={(event) => void placeBooking(event)}>
        <div className="booking-name-fields"><label className="hc-field"><span>First name</span><input name="firstName" autoComplete="given-name" required /></label><label className="hc-field"><span>Last name</span><input name="lastName" autoComplete="family-name" required /></label></div>
        <label className="hc-field"><span>Email address</span><input name="email" type="email" autoComplete="email" required /></label>
        <label className="hc-field"><span>Phone number <small>(optional)</small></span><input name="phone" type="tel" autoComplete="tel" /></label>
        <label className="hc-field"><span>Promotion code <small>(optional)</small></span><input name="promotionCode" autoComplete="off" /></label>
        <button className="hc-button hc-button--primary" type="submit" disabled={busy || secondsLeft === 0}>{busy ? 'Creating booking…' : 'Create booking'}</button>
      </form>
      {error ? <p className="inline-error">{error}</p> : null}
    </section>}
  </div>;
}
