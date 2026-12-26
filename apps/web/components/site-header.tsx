"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useGetCurrentUser } from "@/hooks/auth";
import { useCinemaLocation } from "./location-context";

const links = [
	{ href: "/", label: "Home" },
	{ href: "/movies", label: "Movies" },
	{ href: "/now-showing", label: "Now Showing" },
	{ href: "/coming-soon", label: "Coming Soon" },
	{ href: "/cinemas", label: "Cinemas" },
	{ href: "/offers", label: "Offers" },
	{ href: "/about", label: "About" },
	{ href: "/contact", label: "Contact" },
];

export function SiteHeader({ overlay = false }: { overlay?: boolean }) {
	const [scrolled, setScrolled] = useState(false);
	const pathname = usePathname();
	const overlayOnHome = overlay && pathname === "/";
	const router = useRouter();
	const { locations, selectedLocation, setSelectedLocationId } =
		useCinemaLocation();
	const { user } = useGetCurrentUser();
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

	return (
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
				HERITAGE<span> CINEMA</span>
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
					{accountName}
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
			<details
				className="
					mobile-menu
				"
			>
				<summary aria-label="Open navigation">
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
					<span
						className="
							sr-only
						"
					>
						Menu
					</span>
				</summary>
				<nav aria-label="Mobile navigation">
					{links.map((link) => (
						<Link key={link.href} href={link.href}>
							{link.label}
						</Link>
					))}
					<Link href="/account">{user ? accountName : "Account / tickets"}</Link>
					<Link href="/movies">Book tickets</Link>
				</nav>
			</details>
		</header>
	);
}
