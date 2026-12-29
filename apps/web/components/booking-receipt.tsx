"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { money } from "./cart-context";

type Receipt = {
  reference: string; status: string; currency: string; quantity: number; movieTitle: string;
  cinemaName: string; startsAt: string; timezone: string; subtotalMinor: number; discountMinor: number;
  feeMinor: number; taxMinor: number; totalMinor: number;
  lines: { kind: string; name: string; quantity: number; totalMinor: number }[];
  pickup: { reference: string; status: string } | null;
};

export function BookingReceipt() {
  const reference = useSearchParams().get("booking");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!reference) { setError("Booking reference is missing."); return; }
    let active = true;
    const token = sessionStorage.getItem(`booking:${reference}`);
    apiRequest<Receipt>(`/public/bookings/${encodeURIComponent(reference)}/receipt`, {
      headers: token ? { "X-Guest-Token": token } : {},
    }).then((result) => { if (active) setReceipt(result); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Could not load receipt."); });
    return () => { active = false; };
  }, [reference]);
  if (error) return <p role="alert">{error}</p>;
  if (!receipt) return <p role="status">Loading receipt…</p>;
  return <section className="account-panel">
    <h1>Booking receipt</h1>
    <p>{receipt.reference} · {receipt.status}</p>
    <h2>{receipt.movieTitle}</h2>
    <p>{receipt.cinemaName} · {new Intl.DateTimeFormat("en-NG", { dateStyle: "full", timeStyle: "short", timeZone: receipt.timezone }).format(new Date(receipt.startsAt))}</p>
    {receipt.lines.length ? <ul>{receipt.lines.map((line, index) => <li key={index}>
      {line.quantity} × {line.name} · {money(line.totalMinor, receipt.currency)}
    </li>)}</ul> : <p>{receipt.quantity} ticket(s)</p>}
    <dl className="cart-totals">
      {([["Subtotal", receipt.subtotalMinor], ["Discount", -receipt.discountMinor], ["Fee", receipt.feeMinor],
        ["Tax", receipt.taxMinor], ["Total", receipt.totalMinor]] as const).map(([label, amount]) =>
        <div key={label}><dt>{label}</dt><dd>{money(amount, receipt.currency)}</dd></div>)}
    </dl>
    {receipt.pickup && <p>Pickup reference <strong>{receipt.pickup.reference}</strong> · {receipt.pickup.status}</p>}
    <Link className="text-link" href={`/tickets?booking=${encodeURIComponent(receipt.reference)}`}>View tickets</Link>
  </section>;
}
