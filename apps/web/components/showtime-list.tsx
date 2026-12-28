"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useGetShowtimes } from "@/hooks/showtimes";
import type { ShowtimeSummary } from "@/lib/types";
import { useCinemaLocation } from "./location-context";
import { ShowtimeListSkeleton } from "./skeletons";

function formatTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat("en-NG", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
  }).format(new Date(value));
}

function formatDayKey(value: string, timezone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: timezone,
  }).format(new Date(value));
}

function formatDayParts(value: string, timezone: string) {
  const date = new Date(value);
  return {
    weekday: new Intl.DateTimeFormat("en-NG", {
      weekday: "long",
      timeZone: timezone,
    }).format(date),
    dateLabel: new Intl.DateTimeFormat("en-NG", {
      month: "short",
      day: "numeric",
      timeZone: timezone,
    }).format(date),
  };
}

export function ShowtimeList({
  movieId,
  locationId,
}: {
  movieId?: string;
  locationId?: string;
}) {
  const {
    locations,
    selectedLocation,
    isLocationsLoading,
    setSelectedLocationId,
  } = useCinemaLocation();
  const activeLocation =
    (locationId
      ? locations.find((location) => location.id === locationId)
      : null) ?? selectedLocation;
  const { showtimes, isLoading, isError, error } = useGetShowtimes(
    activeLocation?.id,
    movieId,
  );

  useEffect(() => {
    if (locationId) setSelectedLocationId(locationId);
  }, [locationId, setSelectedLocationId]);

  const availableShowtimes = showtimes
    .filter((item) => item.availableTickets > 0)
    .sort(
      (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
    );

  if (!activeLocation) {
    if (isLocationsLoading || locationId)
      return <ShowtimeListSkeleton grouped={Boolean(movieId)} />;
    return (
      <p
        className="
					muted
				"
      >
        Choose a cinema to see showtimes.
      </p>
    );
  }
  if (isLoading) return <ShowtimeListSkeleton grouped={Boolean(movieId)} />;
  if (isError)
    return (
      <p
        className="
					inline-error
				"
      >
        {error instanceof Error
          ? error.message
          : "Showtimes could not be loaded."}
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

  const renderShowtime = (showtime: ShowtimeSummary) => (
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
            ? (showtime.prices.find(
                (price) => price.seatCategory === "STANDARD",
              )?.amountMinor ?? 0)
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
  );

  if (movieId) {
    const dayGroups: {
      key: string;
      weekday: string;
      dateLabel: string;
      showtimes: ShowtimeSummary[];
    }[] = [];
    for (const showtime of availableShowtimes) {
      const key = formatDayKey(showtime.startsAt, activeLocation.timezone);
      let group = dayGroups.find((entry) => entry.key === key);
      if (!group) {
        group = {
          key,
          ...formatDayParts(showtime.startsAt, activeLocation.timezone),
          showtimes: [],
        };
        dayGroups.push(group);
      }
      group.showtimes.push(showtime);
    }

    return (
      <div
        className="
					showtime-day-groups
				"
      >
        {dayGroups.map((group) => (
          <section
            key={group.key}
            className="
							showtime-day-group
						"
          >
            <div
              className="
								showtime-day-bar
							"
            >
              <span
                className="
									showtime-day-bar__weekday
								"
              >
                {group.weekday}, {""}
              </span>
              <span
                className="
									showtime-day-bar__date
								"
              >
                {group.dateLabel}
              </span>
            </div>
            <div
              className="
								showtime-grid
							"
            >
              {group.showtimes.map(renderShowtime)}
            </div>
          </section>
        ))}
      </div>
    );
  }

  return (
    <div
      className="
				showtime-grid
			"
    >
      {availableShowtimes.map(renderShowtime)}
    </div>
  );
}
