"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useGetConcessions } from "@/hooks/concessions";
import { CartSummary, money, useCart } from "./cart-context";
import { CartCheckout } from "./cart-checkout";

export function CartExperience({ review }: { review: boolean }) {
	const { cart, loading, busy, error, updateCart, refreshCart, setDrawerOpen } =
		useCart();
	const menu = useGetConcessions(cart?.showtime.locationId);
	useEffect(() => {
		void refreshCart();
	}, [refreshCart, review]);

	function addItem(id: string) {
		if (!cart) return;
		const existing = cart.items.find((item) => item.itemId === id);
		const items = cart.items.map((item) => ({
			itemId: item.itemId,
			quantity: item.quantity + (item.itemId === id ? 1 : 0),
		}));
		if (!existing) items.push({ itemId: id, quantity: 1 });
		void updateCart({ items });
	}

	return (
		<main
			className="
				hc-container page-content cart-page
			"
		>
			<div
				className="
					page-intro
				"
			>
				<span
					className="
						eyebrow
					"
				>
					{review ? "Step 3 of 3" : "Step 2 of 3"}
				</span>
				<h1>{review ? "Review your cart" : "Add food & drinks"}</h1>
				<p>
					{review
						? "Check your selections and estimated total."
						: "Concessions are optional and collected at your cinema."}
				</p>
			</div>
			{loading ? (
				<p role="status">Loading your cart…</p>
			) : !cart ? (
				<div
					className="
						empty-state
					"
				>
					{error && <p role="alert">{error}</p>}
					<p>Your cart is empty. Choose a screening to get started.</p>
					<Link
						href="/movies"
						className="
							hc-button
						"
					>
						Browse movies
					</Link>
				</div>
			) : (
				<>
					<div
						className={`
							cart-layout
							${review ? " cart-layout--review" : ""}
						`}
					>
						<section
							className="
								cart-main
							"
						>
							{review ? (
								<>
									<h2>Review and promotion</h2>
									<form
										onSubmit={(event) => {
											event.preventDefault();
											const code = String(
												new FormData(event.currentTarget).get("code") ?? "",
											).trim();
											void updateCart({ promotionCode: code || null });
										}}
										className="
											guest-form
										"
									>
										<label
											className="
												hc-field
											"
										>
											<span>Promotion code (applies to tickets)</span>
											<input
												key={cart.promotionCode ?? ""}
												name="code"
												defaultValue={cart.promotionCode ?? ""}
												maxLength={32}
											/>
										</label>
										<button
											disabled={busy}
											className="
												hc-button hc-button--primary
											"
										>
											Apply code
										</button>
										{cart.promotionCode && (
											<button
												type="button"
												disabled={busy}
												onClick={() => void updateCart({ promotionCode: null })}
												className="
													text-link
												"
											>
												Remove code
											</button>
										)}
									</form>
									<p
										className="
											my-4
										"
									>
										Prices and availability are checked again when a booking is
										created. A draft cart does not reserve tickets.
									</p>
									<Link
										href="/cart"
										className="
											text-link
										"
									>
										← Edit concessions
									</Link>
								</>
							) : (
								<>
									<h2>Menu at {cart.showtime.cinemaName}</h2>
									{menu.isLoading ? (
										<p role="status">Loading menu…</p>
									) : menu.isError ? (
										<p role="alert">
											Unable to load the menu.{" "}
											<button
												onClick={() => void menu.refetch()}
												className="
													text-link
												"
											>
												Retry
											</button>
										</p>
									) : !menu.data?.length ? (
										<p>No concessions are available at this cinema.</p>
									) : (
										<div
											className="
												concession-grid
											"
										>
											{menu.data.map((item) => (
												<article
													key={item.id}
													className="
														concession-card
													"
												>
													{item.imageUrl && (
														<img src={item.imageUrl} alt="" loading="lazy" />
													)}
													<div
														className="
															concession-card__body
														"
													>
														<span
															className="
																eyebrow
															"
														>
															{item.category}
														</span>
														<h3>{item.name}</h3>
														{item.description && <p>{item.description}</p>}
														<strong>
															{money(item.amountMinor, item.currency)}
														</strong>
														<button
															disabled={
																busy ||
																(cart.items.find(
																	(line) => line.itemId === item.id,
																)?.quantity ?? 0) >= 20
															}
															onClick={() => addItem(item.id)}
															className="
																hc-button
															"
														>
															Add to cart
														</button>
													</div>
												</article>
											))}
										</div>
									)}
								</>
							)}
						</section>
						<aside
							className="
								cart-sidebar
							"
						>
							<h2>Your cart</h2>
							<CartSummary />
							{!review && (
								<Link
									href="/cart?step=review"
									className="
										hc-button hc-button--primary
									"
								>
									Review cart
								</Link>
							)}
							{review && <CartCheckout />}
						</aside>
					</div>
					{!review && (
						<button
							onClick={() => setDrawerOpen(true)}
							className="
								cart-mobile-summary hc-button hc-button--primary
							"
						>
							View cart · {money(cart.totalMinor, cart.currency)}
						</button>
					)}
				</>
			)}
		</main>
	);
}
