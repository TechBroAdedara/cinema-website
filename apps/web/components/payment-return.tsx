"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest, ApiError } from "@/lib/api";
import { useCart } from "./cart-context";

type PaymentStatus = {
  status: string;
  bookingStatus: string;
  bookingReference: string;
  confirmation: "CONFIRMED" | "REVIEW_REQUIRED" | "PENDING";
  pickup?: { reference: string; status: string } | null;
};

type View = { kind: "checking" | "waiting" | "paused" | "confirmed" | "review" | "failed" | "refunded" | "error"; message: string; result?: PaymentStatus };

export function PaymentReturn() {
  const { forgetCart } = useCart();
  const [view, setView] = useState<View>({ kind: "checking", message: "Checking your payment…" });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get("booking");
    if (!reference) {
      setView({ kind: "error", message: "Booking details are missing." });
      return;
    }
    const token = sessionStorage.getItem(`booking:${reference}`);
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    setView({ kind: "checking", message: "Checking your payment…" });

    function schedule(message: string) {
      if (++attempts >= 24) {
        setView({ kind: "paused", message: "Confirmation is taking longer than usual. Check again to see the latest payment status." });
      } else {
        setView({ kind: "waiting", message });
        timer = setTimeout(() => void check(), 5000);
      }
    }

    async function check() {
      try {
        const result = await apiRequest<PaymentStatus>(
          `/public/bookings/${encodeURIComponent(reference!)}/payment-confirmation`,
          { method: "POST", headers: token ? { "X-Guest-Token": token } : {} },
        );
        if (!active) return;
        if (result.confirmation === "CONFIRMED") {
          setView({ kind: "confirmed", message: "Your booking is confirmed.", result });
          const saved = localStorage.getItem("heritage-cinema-cart-v1");
          if (saved) {
            try {
              const id = (JSON.parse(saved) as { id: string }).id;
              if (sessionStorage.getItem(`cart-booking:${id}`) === result.bookingReference) {
                sessionStorage.removeItem(`cart-booking:${id}`);
                forgetCart();
              }
            } catch { /* Leave an unreadable cart untouched. */ }
          }
        } else if (result.confirmation === "REVIEW_REQUIRED") {
          setView({ kind: "review", message: "Payment received. Contact the cinema for booking assistance.", result });
        } else if (result.status === "REFUNDED") {
          setView({ kind: "refunded", message: "This payment has been refunded.", result });
        } else if (result.status === "FAILED" || result.status === "ABANDONED") {
          setView({ kind: "failed", message: "Payment was unsuccessful. Please return to the cinema to book again.", result });
        } else {
          schedule("Waiting for payment confirmation. This page will update automatically.");
        }
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiError && [400, 401, 403, 404].includes(error.status)) {
          setView({ kind: "error", message: error.message });
        } else {
          schedule("We could not check the payment yet. Retrying automatically.");
        }
      }
    }
    void check();
    return () => { active = false; if (timer) clearTimeout(timer); };
  }, [retry, forgetCart]);

  const busy = view.kind === "checking" || view.kind === "waiting";
  return (
    <section className="account-panel payment-return">
      <span className="eyebrow">Booking checkout</span>
      <h1>Payment status</h1>
      <div className="payment-return__status" role="status" aria-live="polite">
        {busy && <span className="hc-spinner" aria-hidden="true" />}
        <div>
          <strong>{busy ? "Confirming your payment" : view.kind === "confirmed" ? "Payment confirmed" : view.kind === "review" ? "Booking needs assistance" : "Payment update"}</strong>
          <p>{view.message}</p>
        </div>
      </div>
      {view.result && <dl className="payment-return__details">
        <div><dt>Booking reference</dt><dd>{view.result.bookingReference}</dd></div>
        <div><dt>Payment</dt><dd>{view.result.status.toLowerCase()}</dd></div>
        <div><dt>Booking</dt><dd>{view.result.bookingStatus.toLowerCase().replaceAll("_", " ")}</dd></div>
        {view.result.pickup && <div><dt>Concession pickup</dt><dd>{view.result.pickup.reference}</dd></div>}
      </dl>}
      {view.result?.pickup && <p>Show your pickup reference at the cinema counter.</p>}
      <div className="payment-return__actions">
        {view.kind === "confirmed" && view.result && <>
          <Link className="hc-button hc-button--primary" href={`/tickets?booking=${encodeURIComponent(view.result.bookingReference)}`}>View tickets</Link>
          <Link className="hc-button hc-button--secondary" href={`/receipt?booking=${encodeURIComponent(view.result.bookingReference)}`}>View receipt</Link>
        </>}
        {!busy && view.kind !== "confirmed" && <button className="hc-button hc-button--secondary" onClick={() => setRetry((n) => n + 1)}>Check again</button>}
      </div>
    </section>
  );
}
