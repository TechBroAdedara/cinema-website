"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";

export function PaymentReturn() {
	const [message, setMessage] = useState("Checking your payment…");
	const [booking, setBooking] = useState("");
	const [retry, setRetry] = useState(0);
	useEffect(() => {
		const params = new URLSearchParams(window.location.search);
		const bookingRef = params.get("booking");
		if (!bookingRef) {
			setMessage("Booking details are missing.");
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
				}>(
					`/public/bookings/${encodeURIComponent(bookingRef!)}/payment-status`,
					{ headers: token ? { "X-Guest-Token": token } : {} },
				);
				if (!active) return;
				if (result.confirmation === "CONFIRMED") {
					setMessage("Your booking is confirmed.");
					setBooking(result.bookingReference);
				} else if (result.confirmation === "REVIEW_REQUIRED") {
					setMessage(
						"Payment received. Contact the cinema for booking assistance.",
					);
				} else if (
					result.status === "FAILED" ||
					result.bookingStatus !== "PENDING_PAYMENT"
				) {
					setMessage("This payment or booking is no longer pending.");
				} else {
					setMessage(
						"Waiting for payment confirmation. This page will update automatically.",
					);
					if (++attempts < 24)
						timer = setTimeout(() => void loadStatus(), 5000);
					else setMessage("Payment is still pending. Check again shortly.");
				}
			} catch (error) {
				if (active)
					setMessage(
						error instanceof Error
							? error.message
							: "Unable to retrieve payment status.",
					);
			}
		}
		setBooking("");
		void loadStatus();
		return () => {
			active = false;
			if (timer) clearTimeout(timer);
		};
	}, [retry]);
	return (
		<section
			className="
				account-panel
			"
		>
			<h1>Payment status</h1>
			<p>{message}</p>
			{booking && (
				<Link
					href={`/tickets?booking=${encodeURIComponent(booking)}`}
					className="
						hc-button hc-button--primary
					"
				>
					View tickets
				</Link>
			)}
			<button
				onClick={() => setRetry((n) => n + 1)}
				className="
					hc-button hc-button--secondary
				"
			>
				Check again
			</button>
		</section>
	);
}
