"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useGetShowtimes } from "@/hooks/showtimes";
import { money, useCart } from "./cart-context";

export function OrderStart({ showtimeId }: { showtimeId: string }) {
  const router = useRouter();
  const { showtimes, isLoading, isError } = useGetShowtimes();
  const { cart, loading, busy, error, startCart } = useCart();
  const [quantity, setQuantity] = useState<number | null>(null);
  const show = showtimes.find((item) => item.id === showtimeId);
  const price = show?.prices.find((item) => item.seatCategory === "STANDARD" && item.currency === show.location.currency);
  if (isLoading || loading) return <p role="status">Loading screening…</p>;
  if (isError || !show || !price || !show.availableTickets) {
    return <p>This screening is unavailable. <Link className="text-link" href="/movies">Browse movies</Link></p>;
  }
  const selectedQuantity = Math.min(quantity ?? (cart?.showtime.id === showtimeId ? cart.quantity : 1), 10, show.availableTickets);
  async function next() {
    if (cart && cart.showtime.id !== showtimeId &&
      !window.confirm("Replace your current cart with this screening? Its concessions will be removed.")) return;
    if (await startCart(showtimeId, selectedQuantity)) router.push("/cart");
  }
  return (
    <section className="checkout-summary order-start">
      <span className="eyebrow">Your screening</span>
      <h2>{show.movie.title}</h2>
      <p>{show.location.name} · {show.screen.name}</p>
      <p>{new Intl.DateTimeFormat("en-NG", { dateStyle: "full", timeStyle: "short", timeZone: show.location.timezone }).format(new Date(show.startsAt))}</p>
      <label className="hc-field">
        <span>Number of tickets</span>
        <select value={selectedQuantity} onChange={(event) => setQuantity(Number(event.target.value))}>
          {Array.from({ length: Math.min(10, show.availableTickets) }, (_, index) =>
            <option key={index + 1} value={index + 1}>{index + 1}</option>)}
        </select>
      </label>
      <p>{money(price.amountMinor * selectedQuantity, price.currency)} before fees and discounts.</p>
      <button className="hc-button hc-button--primary" disabled={busy} onClick={() => void next()}>
        {busy ? "Saving…" : "Continue to food & drinks"}
      </button>
      {error && <p role="alert" className="inline-error">{error}</p>}
    </section>
  );
}
