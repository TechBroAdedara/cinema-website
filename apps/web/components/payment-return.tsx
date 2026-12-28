"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { useCart } from "./cart-context";

export function PaymentReturn() {
  const { cart, forgetCart } = useCart();
  const [pickup, setPickup] = useState("");
  const [message, setMessage] = useState("");
  const [checking, setChecking] = useState(true);
  const [waiting, setWaiting] = useState(false);
  const [booking, setBooking] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const bookingRef = params.get("booking");
    setChecking(true);
    setWaiting(false);
    setBooking("");
    if (!bookingRef) {
      setMessage("Booking details are missing.");
      setChecking(false);
      return;
    }
    const token = sessionStorage.getItem(`booking:${bookingRef}`);
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    async function loadStatus() {
      try {
        const result = await apiRequest<{
          status: string;
          bookingStatus: string;
          bookingReference: string;
          confirmation: string;
          pickup?: { reference: string; status: string } | null;
        }>(
          `/public/bookings/${encodeURIComponent(bookingRef!)}/payment-status`,
          { headers: token ? { "X-Guest-Token": token } : {} },
        );
        if (!active) return;
        setChecking(false);
        if (result.confirmation === "CONFIRMED") {
          setWaiting(false);
          setMessage("Your booking is confirmed.");
          setBooking(result.bookingReference);
          setPickup(result.pickup?.reference ?? "");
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
          setWaiting(false);
          setMessage(
            "Payment received. Contact the cinema for booking assistance.",
          );
        } else if (
          result.status === "FAILED" ||
          result.bookingStatus !== "PENDING_PAYMENT"
        ) {
          setWaiting(false);
          setMessage("This payment or booking is no longer pending.");
        } else {
          setMessage(
            "Waiting for payment confirmation. This page will update automatically.",
          );
          if (++attempts < 24) {
            setWaiting(true);
            timer = setTimeout(() => void loadStatus(), 5000);
          } else {
            setWaiting(false);
            setMessage("Payment is still pending. Check again shortly.");
          }
        }
      } catch (error) {
        if (active) {
          setChecking(false);
          setWaiting(false);
          setMessage(
            error instanceof Error
              ? error.message
              : "Unable to retrieve payment status.",
          );
        }
      }
    }
    void loadStatus();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [retry, forgetCart]);
  return (
    <section
      className="
				account-panel
			"
    >
      <h1>Payment status</h1>
      {checking || waiting ? (
        <div className="payment-wait" role="status" aria-live="polite">
          <span className="hc-spinner" aria-hidden="true" />
          <div>
            <strong>
              {checking
                ? "Confirming your payment…"
                : "Waiting for payment confirmation…"}
            </strong>
            <p>Please keep this page open. We will update automatically.</p>
          </div>
        </div>
      ) : (
        <p role="status">{message}</p>
      )}
      {!checking && !waiting && booking && (
        <Link
          href={`/tickets?booking=${encodeURIComponent(booking)}`}
          className="
						hc-button hc-button--primary
					"
        >
          View tickets
        </Link>
      )}
      {!checking && pickup && <p>Concession pickup reference <strong>{pickup}</strong>. Show this at the cinema counter.</p>}
      <button
        onClick={() => setRetry((n) => n + 1)}
        disabled={checking || waiting}
        className="
					hc-button hc-button--secondary
				"
      >
        Check again
      </button>
    </section>
  );
}
