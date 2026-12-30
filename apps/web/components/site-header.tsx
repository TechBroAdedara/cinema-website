"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Skeleton } from "@cinema/ui";
import { useGetCurrentUser } from "@/hooks/auth";
import { useGetCmsPages } from "@/hooks/cms";
import { useCinemaLocation } from "./location-context";
import { CartTrigger } from "./cart-context";

const staticLinks = [
	{ href: "/", label: "Home" },
	{ href: "/movies", label: "Movies" },
	{ href: "/concessions", label: "Food & Drinks" },
	//   { href: "/now-showing", label: "Now Showing" },
	//   { href: "/coming-soon", label: "Coming Soon" },
	{ href: "/cinemas", label: "Cinemas" },
	{ href: "/offers", label: "Offers" },
];

const reservedSlugs = new Set([
	"movies",
	"now-showing",
	"coming-soon",
	"cinemas",
	"offers",
	"concessions",
	"account",
	"tickets",
	"checkout",
	"login",
	"register",
	"auth",
	"admin",
	"staff",
	"payment",
]);

function navLabel(slug: string) {
	return slug
		.split("-")
		.filter(Boolean)
		.map((part) => part.charAt(0).toUpperCase() + part.slice(1))
		.join(" ");
}

export function SiteHeader({ overlay = false }: { overlay?: boolean }) {
	const [scrolled, setScrolled] = useState(false);
	const [menuOpen, setMenuOpen] = useState(false);
	const [locationPromptOpen, setLocationPromptOpen] = useState(false);
	const pathname = usePathname();
	const overlayOnHome = overlay && pathname === "/";
	const router = useRouter();
	const menuRef = useRef<HTMLDivElement>(null);
	const {
		locations,
		selectedLocation,
		locationConfirmed,
		confirmLocation,
		setSelectedLocationId,
	} = useCinemaLocation();
	const { user, isLoading: userLoading } = useGetCurrentUser();
	const canCollect = Boolean(
		user &&
			(user.isSuperAdmin ||
				user.permissions.includes("concessions.fulfill") ||
				Object.values(user.locationPermissions).some((permissions) =>
					permissions.includes("concessions.fulfill"),
				)),
	);
	const { pages: cmsPages } = useGetCmsPages();
	const links = [
		...staticLinks,
		...cmsPages
			.filter((page) => !reservedSlugs.has(page.slug))
			.map((page) => ({ href: `/${page.slug}`, label: navLabel(page.slug) })),
	];
	const accountName = user
		? `${user.firstName} ${user.lastName}`.trim() || user.email
		: "Account";
	function chooseLocation(id: string) {
		setSelectedLocationId(id);
		if (pathname.startsWith("/cinemas/")) {
			const location = locations.find((item) => item.id === id);
			if (location) router.push(`/cinemas/${location.branchCode}`);
		}
	}
	const locationLabel = selectedLocation
		? `${selectedLocation.city} · ${selectedLocation.branchCode}`
		: "Choose location";
	const showLocationPrompt = !locationConfirmed && !!selectedLocation;
	const openLocationPicker = () => {
		setMenuOpen(true);
		setLocationPromptOpen(false);
	};
	useEffect(() => {
		if (locationConfirmed) setLocationPromptOpen(false);
	}, [locationConfirmed]);
	useEffect(() => {
		if (!overlayOnHome) {
			setScrolled(false);
			return;
		}
		const updateScrollState = () => setScrolled(window.scrollY > 24);
		updateScrollState();
		window.addEventListener("scroll", updateScrollState, { passive: true });
		return () => window.removeEventListener("scroll", updateScrollState);
	}, [overlayOnHome]);

	useEffect(() => {
		if (!menuOpen) return;
		const onPointerDown = (event: PointerEvent) => {
			if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") setMenuOpen(false);
		};
		document.addEventListener("pointerdown", onPointerDown);
		document.addEventListener("keydown", onKeyDown);
		return () => {
			document.removeEventListener("pointerdown", onPointerDown);
			document.removeEventListener("keydown", onKeyDown);
		};
	}, [menuOpen]);

	useEffect(() => {
		setMenuOpen(false);
	}, [pathname]);

	useEffect(() => {
		if (showLocationPrompt) setLocationPromptOpen(true);
	}, [showLocationPrompt]);

	return (
		<>
			<header
				className={`
					site-header hc-container
					${overlayOnHome ? ` site-header--overlay${scrolled ? " is-scrolled" : ""}` : ""}
				`}
			>
				<Link
					href="/"
					aria-label="Heritage Cinema home"
					className="
						site-brand
					"
				>
					<img
						src="/images/heritage-cinemas.svg"
						alt="Heritage Cinemas"
						className="
							site-brand__logo
						"
					/>
				</Link>
				<nav
					aria-label="Primary navigation"
					className="
						site-nav
					"
				>
					{links.map((link) => (
						<Link key={link.href} href={link.href}>
							{link.label}
						</Link>
					))}
				</nav>
				<div
					className="
						site-actions
					"
				>
					<CartTrigger />
					{canCollect && (
						<Link
							href="/staff/pickups"
							className="
								account-link
							"
						>
							Pickups
						</Link>
					)}
					<button
						type="button"
						aria-label={`Selected cinema: ${locationLabel}. Change location`}
						onClick={openLocationPicker}
						className={`
							mobile-location-button
							${showLocationPrompt ? " mobile-location-button--attention" : ""}
						`}
					>
						<span
							aria-hidden="true"
							className="
								mobile-location-button__icon
							"
						>
							<svg viewBox="0 0 24 24" width="14" height="14" fill="none">
								<path
									d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10Z"
									stroke="currentColor"
									strokeWidth="1.7"
								/>
								<circle
									cx="12"
									cy="11"
									r="2.5"
									stroke="currentColor"
									strokeWidth="1.7"
								/>
							</svg>
						</span>
						<span
							className="
								mobile-location-button__label
							"
						>
							{selectedLocation?.city ?? null}
						</span>
						<span
							aria-hidden="true"
							className="
								mobile-location-button__chevron
							"
						>
							▾
						</span>
					</button>
					<label
						className="
							location-control
						"
					>
						<span>Heritage location</span>
						<select
							aria-label="Select Heritage Cinema location"
							value={selectedLocation?.id ?? ""}
							onChange={(event) => chooseLocation(event.target.value)}
						>
							{!locations.length ? (
								<option value="">Locations unavailable</option>
							) : null}
							{locations.map((location) => (
								<option key={location.id} value={location.id}>
									{location.city} · {location.branchCode}
								</option>
							))}
						</select>
					</label>
					<Link
						href="/account"
						className="
							account-link
						"
					>
						{userLoading && !user ? (
							<Skeleton
								height={14}
								width={72}
								radius={999}
								className="
									inline-block
									align-middle
								"
							/>
						) : (
							accountName
						)}
					</Link>
					<Link
						href="/movies"
						className="
							hc-button hc-button--primary header-book
						"
					>
						Book tickets
					</Link>
				</div>
				<div
					ref={menuRef}
					className="
						mobile-menu
					"
				>
					<button
						type="button"
						aria-label="Open navigation"
						aria-controls="mobile-navigation"
						aria-expanded={menuOpen}
						onClick={() => setMenuOpen((open) => !open)}
						className={`
							mobile-menu__trigger
							${showLocationPrompt ? " mobile-menu__trigger--attention" : ""}
						`}
					>
						<span
							aria-hidden="true"
							className="
								mobile-menu__icon
							"
						>
							<i />
							<i />
							<i />
						</span>
						{showLocationPrompt ? (
							<span
								aria-hidden="true"
								className="
									mobile-menu__attention-dot
								"
							/>
						) : null}
						<span
							className="
								sr-only
							"
						>
							Menu
						</span>
					</button>
					{menuOpen ? (
						<nav id="mobile-navigation" aria-label="Mobile navigation">
							<label
								className="
									mobile-menu__location
								"
							>
								<span>Heritage location</span>
								<select
									aria-label="Select Heritage Cinema location"
									value={selectedLocation?.id ?? ""}
									onChange={(event) => {
										chooseLocation(event.target.value);
										setMenuOpen(false);
									}}
								>
									{!locations.length ? (
										<option value="">Locations unavailable</option>
									) : null}
									{locations.map((location) => (
										<option key={location.id} value={location.id}>
											{location.city} · {location.branchCode}
										</option>
									))}
								</select>
							</label>
							{links.map((link) => (
								<Link
									key={link.href}
									href={link.href}
									onClick={() => setMenuOpen(false)}
								>
									{link.label}
								</Link>
							))}
							<Link href="/account" onClick={() => setMenuOpen(false)}>
								{user ? accountName : "Account / tickets"}
							</Link>
							{canCollect && (
								<Link href="/staff/pickups" onClick={() => setMenuOpen(false)}>
									Concession pickups
								</Link>
							)}
							<Link href="/movies" onClick={() => setMenuOpen(false)}>
								Book tickets
							</Link>
						</nav>
					) : null}
				</div>
				{showLocationPrompt && locationPromptOpen ? (
					<div
						role="status"
						aria-live="polite"
						className="location-prompt"
					>
						<div
							className="
								location-prompt__inner
							"
						>
							<div
								className="
									location-prompt__copy
								"
							>
								<strong>Confirm your cinema</strong>
								<p>
									Showtimes and prices are shown for <span>{locationLabel}</span>.
									Change it if this isn&apos;t your location.
								</p>
							</div>
							<div
								className="
									location-prompt__actions
								"
							>
								<button
									type="button"
									onClick={confirmLocation}
									className="
										hc-button hc-button--primary location-prompt__confirm
									"
								>
									Use {selectedLocation?.city ?? "this location"}
								</button>
								<button
									type="button"
									onClick={openLocationPicker}
									className="
										hc-button location-prompt__change
									"
								>
									Change
								</button>
							</div>
						</div>
					</div>
				) : null}
			</header>
		</>
	);
}
