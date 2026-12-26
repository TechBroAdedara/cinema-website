"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useGetShowtimes } from "@/hooks/showtimes";
import { useCinemaLocation } from "./location-context";

function formatTime(value: string, timezone: string) {
	return new Intl.DateTimeFormat("en-NG", {
		hour: "numeric",
		minute: "2-digit",
		timeZone: timezone,
	}).format(new Date(value));
}

export function ShowtimeList({
	movieId,
	locationId,
}: {
	movieId?: string;
	locationId?: string;
}) {
	const { locations, selectedLocation, setSelectedLocationId } =
		useCinemaLocation();
	const activeLocation =
		(locationId
			? locations.find((location) => location.id === locationId)
			: null) ?? selectedLocation;
	const { showtimes, isLoading, isError, error } = useGetShowtimes(activeLocation?.id, movieId);

	useEffect(() => {
		if (locationId) setSelectedLocationId(locationId);
	}, [locationId, setSelectedLocationId]);

	const availableShowtimes = showtimes.filter((item) => item.availableTickets > 0);

	if (!activeLocation)
		return (
			<p
				className="
					muted
				"
			>
				Choose a cinema to see showtimes.
			</p>
		);
	if (isLoading)
		return (
			<p
				className="
					muted
				"
			>
				Loading showtimes for {activeLocation.name}…
			</p>
		);
	if (isError)
		return (
			<p
				className="
					inline-error
				"
			>
				{error instanceof Error ? error.message : "Showtimes could not be loaded."}
			</p>
		);
	if (!availableShowtimes.length)
		return (
			<div
				className="
					empty-state
				"
			>
				<strong>No available showtimes</strong>
				<p>
					There are no scheduled screenings with seats available at{" "}
					{activeLocation.name} right now.
				</p>
				<Link href="/cinemas">View other Heritage locations</Link>
			</div>
		);

	return (
		<div
			className="
				showtime-grid
			"
		>
			{availableShowtimes.map((showtime) => (
				<Link
					key={showtime.id}
					href={`/checkout?showtimeId=${encodeURIComponent(showtime.id)}`}
					className="
						showtime-option
					"
				>
					<strong>
						{movieId
							? formatTime(showtime.startsAt, activeLocation.timezone)
							: showtime.movie.title}
					</strong>
					{!movieId ? (
						<span>
							{formatTime(showtime.startsAt, activeLocation.timezone)} ·{" "}
							{new Intl.DateTimeFormat("en-NG", {
								weekday: "short",
								month: "short",
								day: "numeric",
								timeZone: activeLocation.timezone,
							}).format(new Date(showtime.startsAt))}
						</span>
					) : null}
					<span>{showtime.screen.name}</span>
					<small>
						{showtime.availableTickets} tickets · from{" "}
						{new Intl.NumberFormat("en-NG", {
							style: "currency",
							currency: showtime.location.currency,
						}).format(
							(showtime.prices.length
								? (showtime.prices.find((price) => price.seatCategory === 'STANDARD')?.amountMinor ?? 0)
								: 0) / 100,
						)}
					</small>
					<span
						className="
							hc-button hc-button--primary
						"
					>
						{movieId ? "Select time" : "Book tickets"}
					</span>
				</Link>
			))}
		</div>
	);
}
