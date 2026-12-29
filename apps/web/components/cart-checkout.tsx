"use client";

import { useEffect, useState } from "react";
import { useGetCurrentUser } from "@/hooks/auth";
import { apiRequest } from "@/lib/api";
import { useCart } from "./cart-context";

export function CartCheckout() {
	const { cart, checkoutCart, forgetCart, busy } = useCart();
	const { user } = useGetCurrentUser();
	const [reference, setReference] = useState("");
	const [error, setError] = useState("");
	const [working, setWorking] = useState(false);
	useEffect(() => {
		setReference(
			cart?.booking?.reference ??
				(cart ? (sessionStorage.getItem(`cart-booking:${cart.id}`) ?? "") : ""),
		);
	}, [cart?.id, cart?.booking?.reference]);
	if (!cart) return null;
	async function create(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		setError("");
		try {
			setReference(
				await checkoutCart({
					firstName: String(form.get("firstName")),
					lastName: String(form.get("lastName")),
					email: String(form.get("email")),
					phone: String(form.get("phone") || "") || undefined,
				}),
			);
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "Could not create your booking.",
			);
		}
	}
	async function pay() {
		setWorking(true);
		setError("");
		try {
			const token = sessionStorage.getItem(`booking:${reference}`);
			const result = await apiRequest<{ checkoutUrl: string }>(
				`/public/bookings/${reference}/payment`,
				{
					method: "POST",
					headers: token ? { "X-Guest-Token": token } : {},
				},
			);
			window.location.assign(result.checkoutUrl);
		} catch (cause) {
			setError(
				cause instanceof Error ? cause.message : "Could not start payment.",
			);
		} finally {
			setWorking(false);
		}
	}
	async function cancel() {
		setWorking(true);
		setError("");
		try {
			const token = sessionStorage.getItem(`booking:${reference}`);
			await apiRequest(`/public/admission-bookings/${reference}/cancel`, {
				method: "POST",
				headers: token ? { "X-Guest-Token": token } : {},
			});
			sessionStorage.removeItem(`cart-booking:${cart!.id}`);
			forgetCart();
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "Could not cancel the booking.",
			);
		} finally {
			setWorking(false);
		}
	}
	return (
		<section>
			<h3
				className="
					mt-4
					font-bold
				"
			>
				Checkout
			</h3>
			{reference ? (
				<>
					<p>
						Booking {reference} is awaiting payment. Tickets are held for 10
						minutes.
					</p>
					<div
						className="
							gap-4
							flex flex-col
							mt-4
							md:flex-row
						"
					>
						<button
							disabled={working}
							onClick={() => void pay()}
							className="
								hc-button hc-button--primary
							"
						>
							Continue to payment
						</button>
						<button
							disabled={working}
							onClick={() => void cancel()}
							className="
								text-link
							"
						>
							Cancel booking
						</button>
						<button
							disabled={working}
							onClick={() => {
								sessionStorage.removeItem(`cart-booking:${cart.id}`);
								forgetCart();
							}}
							className="
								text-link
							"
						>
							Start a new cart
						</button>
					</div>
				</>
			) : (
				<form
					onSubmit={create}
					className="
						guest-form
					"
				>
					<label
						className="
							hc-field
						"
					>
						<span>First name</span>
						<input
							name="firstName"
							required
							maxLength={120}
							autoComplete="given-name"
							defaultValue={user?.firstName ?? ""}
						/>
					</label>
					<label
						className="
							hc-field
						"
					>
						<span>Last name</span>
						<input
							name="lastName"
							required
							maxLength={120}
							autoComplete="family-name"
							defaultValue={user?.lastName ?? ""}
						/>
					</label>
					<label
						className="
							hc-field
						"
					>
						<span>Email</span>
						<input
							name="email"
							type="email"
							required
							maxLength={255}
							autoComplete="email"
							defaultValue={user?.email ?? ""}
						/>
					</label>
					<label
						className="
							hc-field
						"
					>
						<span>Phone (optional)</span>
						<input name="phone" type="tel" maxLength={32} autoComplete="tel" />
					</label>
					<button
						disabled={busy || !cart.canCheckout}
						className="
							hc-button hc-button--primary
						"
					>
						Create booking
					</button>
				</form>
			)}
			{error && <p role="alert">{error}</p>}
		</section>
	);
}
