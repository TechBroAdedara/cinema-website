"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useGetCurrentUser } from "@/hooks/auth";
import { apiRequest } from "@/lib/api";
import { useCinemaLocation } from "./location-context";

type Pickup = {
  reference: string; status: string; collectedAt: string | null; bookingReference: string;
  bookingStatus: string; movieTitle: string; startsAt: string; refundReview: boolean;
  lines: { name: string; quantity: number }[];
};
type Metrics = { checkouts: number; confirmed: number; pendingPickups: number; collected: number; exceptions: number; paymentReviews: number };

export function StaffPickups() {
  const { user, isLoading } = useGetCurrentUser();
  const { locations } = useCinemaLocation();
  const [locationId, setLocationId] = useState("");
  const [status, setStatus] = useState("PENDING");
  const [input, setInput] = useState("");
  const [reference, setReference] = useState("");
  const [rows, setRows] = useState<Pickup[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const allowed = locations.filter((loc) => user?.isSuperAdmin || user?.locationIds.includes(loc.id));

  useEffect(() => {
    if (!locationId && allowed[0]) setLocationId(allowed[0].id);
  }, [locationId, allowed]);

  useEffect(() => {
    if (!locationId) return;
    let active = true;
    setRows([]);
    setMetrics(null);
    const base = `/staff/locations/${encodeURIComponent(locationId)}/concession-pickups`;
    const query = new URLSearchParams(reference ? { reference } : { status });
    Promise.all([apiRequest<Pickup[]>(`${base}?${query}`), apiRequest<Metrics>(`${base}/metrics`)])
      .then(([items, summary]) => { if (active) { setRows(items); setMetrics(summary); } })
      .catch((error: unknown) => { if (active) setMessage(error instanceof Error ? error.message : "Could not load pickups."); });
    return () => { active = false; };
  }, [locationId, status, reference, revision]);

  async function collect(pickup: Pickup) {
    if (!window.confirm(`Confirm collection of ${pickup.reference}?`)) return;
    setBusy(true);
    setMessage("");
    try {
      await apiRequest(`/staff/locations/${locationId}/concession-pickups/${pickup.reference}/collect`, { method: "POST" });
      setMessage("Collection recorded.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Collection failed.");
    } finally { setBusy(false); setRevision((n) => n + 1); }
  }

  if (isLoading) return <p role="status">Loading staff account…</p>;
  if (!user) return <p>Please <Link className="text-link" href="/login">sign in</Link> to manage pickups.</p>;
  return <section className="account-panel">
    <span className="eyebrow">Staff operations</span>
    <h1>Concession pickups</h1>
    <p>Find a paid order by its pickup reference and confirm collection at the counter.</p>
    <label className="hc-field"><span>Cinema</span>
      <select value={locationId} onChange={(e) => { setLocationId(e.target.value); setReference(""); setInput(""); setMessage(""); }}>
        {!allowed.length && <option value="">No assigned cinemas</option>}
        {allowed.map((loc) => <option key={loc.id} value={loc.id}>{loc.name}</option>)}
      </select>
    </label>
    <form className="guest-form" onSubmit={(e) => { e.preventDefault(); setReference(input.trim().toUpperCase()); setMessage(""); setRevision((n) => n + 1); }}>
      <label className="hc-field"><span>Pickup reference</span><input value={input} onChange={(e) => setInput(e.target.value)} placeholder="HP-…" maxLength={23} required /></label>
      <button className="hc-button hc-button--primary" disabled={!locationId}>Find order</button>
      <button type="button" className="hc-button" onClick={() => { setReference(""); setInput(""); setMessage(""); }}>Show queue</button>
    </form>
    <label className="hc-field"><span>Queue status</span>
      <select value={status} onChange={(e) => { setStatus(e.target.value); setReference(""); setInput(""); }}>
        <option value="PENDING">Awaiting collection</option><option value="COLLECTED">Collected</option><option value="CANCELLED">Cancelled</option>
      </select>
    </label>
    <button className="text-link" onClick={() => setRevision((n) => n + 1)}>Refresh</button>
    {message && <p role="status">{message}</p>}
    {rows.length === 0 && locationId && <p>No matching pickups loaded.</p>}
    {rows.map((pickup) => <article className="checkout-summary" key={pickup.reference}>
      <h2>{pickup.reference}</h2>
      <p>{pickup.movieTitle} · {new Date(pickup.startsAt).toLocaleString()}</p>
      <p>Booking {pickup.bookingReference} · {pickup.status}</p>
      <ul>{pickup.lines.map((line) => <li key={line.name}>{line.quantity} × {line.name}</li>)}</ul>
      {pickup.refundReview && <p>Refund review in progress or completed.</p>}
      {pickup.status === "PENDING" && <button className="hc-button hc-button--primary"
        disabled={busy || pickup.refundReview || pickup.bookingStatus !== "CONFIRMED"} onClick={() => void collect(pickup)}>Confirm collection</button>}
    </article>)}
    {metrics && <section><h2>Pilot activity</h2>
      <p>Last 7 days · {metrics.confirmed} of {metrics.checkouts} cart bookings confirmed</p>
      <p>{metrics.pendingPickups} awaiting collection · {metrics.collected} collected in 7 days</p>
      <p>{metrics.paymentReviews} payment reviews · {metrics.exceptions} pickup exceptions in 7 days</p>
    </section>}
    <Link className="text-link" href="/staff/scanner">Ticket scanner</Link>
  </section>;
}
