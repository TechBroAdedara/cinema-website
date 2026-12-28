"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useGetCurrentUser } from "@/hooks/auth";
import { useGetShowtimes } from "@/hooks/showtimes";
import { apiRequest } from "@/lib/api";
import { useCinemaLocation } from "./location-context";
import { CheckoutSkeleton } from "./skeletons";

interface Booking {
  reference: string;
  status: string;
  quantity: number;
  totalMinor: number;
  currency: string;
}

export function CheckoutEntry({ showtimeId, initialQuantity = 1, promotionCode }: {
  showtimeId: string; initialQuantity?: number; promotionCode?: string;
}) {
  const { showtimes, isLoading, error: showError } = useGetShowtimes();
  const { selectedLocation, setSelectedLocationId } = useCinemaLocation();
  const { user } = useGetCurrentUser();
  const show = showtimes.find((item) => item.id === showtimeId);
  const [email, setEmail] = useState("");
  const [quantity, setQuantity] = useState(initialQuantity);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const attempt = useRef<{ key: string; token: string } | null>(null);
  useEffect(() => {
    if (user?.email) setEmail(user.email);
  }, [user?.email]);
  const price = show?.prices.find((item) => item.seatCategory === "STANDARD");
  const money = (amount: number, currency: string) =>
    new Intl.NumberFormat("en-NG", { style: "currency", currency }).format(
      amount / 100,
    );

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    if (!attempt.current)
      attempt.current = {
        key: crypto.randomUUID(),
        token: crypto.randomUUID() + crypto.randomUUID(),
      };
    try {
      const result = await apiRequest<Booking>("/public/admission-bookings", {
        method: "POST",
        headers: { "Idempotency-Key": attempt.current.key },
        body: JSON.stringify({
          showtimeId,
          quantity,
          guestToken: attempt.current.token,
          firstName: form.get("firstName"),
          lastName: form.get("lastName"),
          email: form.get("email"),
          phone: form.get("phone") || undefined,
          promotionCode: form.get("promotionCode") || undefined,
        }),
      });
      sessionStorage.setItem(
        `booking:${result.reference}`,
        attempt.current.token,
      );
      setBooking(result);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Booking could not be created.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function pay() {
    if (!booking) return;
    setBusy(true);
    setError("");
    try {
      const token = sessionStorage.getItem(`booking:${booking.reference}`);
      const result = await apiRequest<{ checkoutUrl: string }>(
        `/public/bookings/${booking.reference}/payment`,
        {
          method: "POST",
          headers: token ? { "X-Guest-Token": token } : {},
        },
      );
      window.location.assign(result.checkoutUrl);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Payment could not be started.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) return <CheckoutSkeleton />;
  if (!show || !price || (!booking && show.availableTickets < 1))
    return (
      <div className="empty-state">
        <p>
          {showError instanceof Error
            ? showError.message
            : "This screening is unavailable."}
        </p>
        <Link href="/movies">Browse movies</Link>
      </div>
    );
  if (selectedLocation && selectedLocation.id !== show.location.id)
    return (
      <div className="empty-state">
        <strong>Change your cinema before checkout</strong>
        <p>This screening is at {show.location.name}.</p>
        <button
          className="hc-button hc-button--primary"
          onClick={() => setSelectedLocationId(show.location.id)}
        >
          Switch to {show.location.name}
        </button>
      </div>
    );
  const startsAt = new Intl.DateTimeFormat("en-NG", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: show.location.timezone,
  }).format(new Date(show.startsAt));
  return (
    <div className="checkout-layout checkout-layout--booking">
      <section className="checkout-summary">
        <span className="eyebrow">Your screening</span>
        <h2>{show.movie.title}</h2>
        <p>
          {show.location.name} · {show.screen.name}
        </p>
        <p>{startsAt}</p>
        <p>General admission. Choose any available seat in the room.</p>
        <Link className="text-link" href={`/movies/${show.movie.slug}`}>
          Change screening
        </Link>
      </section>
      <section className="checkout-choice booking-details">
        {booking ? (
          <>
            <h2>Complete payment</h2>
            <p>Booking {booking.reference}</p>
            <p>
              {booking.quantity} ticket(s) ·{" "}
              {money(booking.totalMinor, booking.currency)}
            </p>
            <button
              className="hc-button hc-button--primary"
              disabled={busy}
              onClick={() => void pay()}
            >
              Continue to payment
            </button>
          </>
        ) : (
          <>
            <span className="eyebrow">General admission</span>
            <h2>Choose your tickets</h2>
            <form
              className="guest-form"
              onSubmit={(event) => void create(event)}
            >
              <label className="hc-field">
                <span>Number of tickets</span>
                <select
                  value={quantity}
                  onChange={(e) => {
                    setQuantity(Number(e.target.value));
                    attempt.current = null;
                  }}
                >
                  {Array.from(
                    { length: Math.min(10, show.availableTickets) },
                    (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {i + 1}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <p>
                {money(price.amountMinor * quantity, price.currency)} before any
                fees or discounts.
              </p>
              <div className="booking-name-fields">
                <label className="hc-field">
                  <span>First name</span>
                  <input name="firstName" required autoComplete="given-name" />
                </label>
                <label className="hc-field">
                  <span>Last name</span>
                  <input name="lastName" required autoComplete="family-name" />
                </label>
              </div>
              <label className="hc-field">
                <span>Email address</span>
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>
              <label className="hc-field">
                <span>Phone number (optional)</span>
                <input name="phone" type="tel" autoComplete="tel" />
              </label>
              <label className="hc-field">
                <span>Promotion code (optional)</span>
                <input name="promotionCode" defaultValue={promotionCode} maxLength={32} />
              </label>
              <button className="hc-button hc-button--primary" disabled={busy}>
                {busy ? "Creating booking…" : "Create booking"}
              </button>
            </form>
          </>
        )}
        {error && <p className="inline-error">{error}</p>}
      </section>
    </div>
  );
}
