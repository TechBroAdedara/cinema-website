"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useGetShowtimes } from "@/hooks/showtimes";
import { cinemaDateKey, dateLabel, dateQueryRange, shiftDate } from "@/lib/showtime-dates";
import type { ShowtimeSummary } from "@/lib/types";
import { useCinemaLocation } from "./location-context";
import { ShowtimeListSkeleton } from "./skeletons";

export function HomeShowtimes() {
  const { selectedLocation, isLocationsLoading } = useCinemaLocation();
  const [chosenDate, setChosenDate] = useState("");
  const daysRef = useRef<HTMLDivElement>(null);
  const timezone = selectedLocation?.timezone ?? "UTC";
  const today = cinemaDateKey(new Date(), timezone);
  const selected = chosenDate >= today ? chosenDate : today;
  const daysAhead = Math.round((Date.parse(`${selected}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  const weekStart = shiftDate(today, Math.floor(daysAhead / 7) * 7);
  useEffect(() => {
    const days = daysRef.current;
    const active = days?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!days || !active || days.scrollWidth <= days.clientWidth) return;
    const container = days.getBoundingClientRect();
    const button = active.getBoundingClientRect();
    if (button.left < container.left) days.scrollLeft += button.left - container.left;
    else if (button.right > container.right) days.scrollLeft += button.right - container.right;
  }, [selected, weekStart, selectedLocation?.id]);
  const { showtimes, isLoading, isError, refetch } = useGetShowtimes(
    selectedLocation?.id, undefined, dateQueryRange(selected), Boolean(selectedLocation),
  );
  const groups = new Map<string, { movie: ShowtimeSummary["movie"]; times: ShowtimeSummary[] }>();
  for (const show of showtimes) {
    if (show.availableTickets <= 0 || new Date(show.startsAt).getTime() <= Date.now() || cinemaDateKey(show.startsAt, timezone) !== selected) continue;
    const group = groups.get(show.movie.id) ?? { movie: show.movie, times: [] };
    group.times.push(show);
    groups.set(show.movie.id, group);
  }
  const timeFormat = new Intl.DateTimeFormat("en-NG", { timeZone: timezone, hour: "numeric", minute: "2-digit" });

  return (
    <section className="home-showtimes" aria-labelledby="home-showtimes-title">
      <div className="home-showtimes__heading">
        <div>
          <span className="eyebrow">Plan your visit</span>
          <h2 id="home-showtimes-title">Showtimes</h2>
          {selectedLocation && <p>Screenings at {selectedLocation.name}</p>}
        </div>
        <Link className="text-link" href="/movies">See all films ↗</Link>
      </div>
      {isLocationsLoading ? <ShowtimeListSkeleton grouped /> : !selectedLocation ? <p>Choose a cinema to see showtimes.</p> : <>
        <div className="home-showtimes__controls">
          <button className="hc-button" type="button" aria-label="Previous day" disabled={selected === today} onClick={() => setChosenDate(shiftDate(selected, -1))}>‹</button>
          <div ref={daysRef} className="home-showtimes__days" aria-label="Choose a screening day">
            {Array.from({ length: 7 }, (_, index) => shiftDate(weekStart, index)).map((day) => (
              <button type="button" key={day} aria-pressed={selected === day} onClick={() => setChosenDate(day)}>
                <span>{day === today ? "Today" : dateLabel(day, { weekday: "short" })}</span>
                <strong>{dateLabel(day, { day: "numeric", month: "short" })}</strong>
              </button>
            ))}
          </div>
          <button className="hc-button" type="button" aria-label="Next day" onClick={() => setChosenDate(shiftDate(selected, 1))}>›</button>
        </div>
        <label className="home-showtimes__date">Jump to date
          <input type="date" min={today} value={selected} onChange={(event) => {
            if (event.target.value >= today) setChosenDate(event.target.value);
          }} />
        </label>
        <div aria-live="polite">
          {isLoading ? <ShowtimeListSkeleton grouped /> : isError ? <div className="empty-state">
            <p>Showtimes could not be loaded.</p><button className="hc-button" onClick={() => void refetch()}>Try again</button>
          </div> : !groups.size ? <div className="empty-state">
            <strong>No available showtimes</strong><p>There are no screenings with seats available for {dateLabel(selected, { weekday: "long", month: "long", day: "numeric" })}.</p>
          </div> : <div className="home-showtimes__movies">
            {Array.from(groups.values()).map(({ movie, times }) => (
              <article key={movie.id} className="home-showtimes__movie">
                <Link href={`/movies/${movie.slug}`} className="home-showtimes__poster" aria-label={`View ${movie.title}`}>
                  {movie.posterUrl ? <img src={movie.posterUrl} alt="" loading="lazy" /> : <span>{movie.title}</span>}
                </Link>
                <div><h3><Link href={`/movies/${movie.slug}`}>{movie.title}</Link></h3>
                  <div className="home-showtimes__times">
                    {times.map((show) => <Link key={show.id} className="hc-button" href={`/order?showtimeId=${encodeURIComponent(show.id)}`}>
                      {timeFormat.format(new Date(show.startsAt))} <small>· {show.screen.name}</small>
                    </Link>)}
                  </div>
                </div>
              </article>
            ))}
          </div>}
        </div>
      </>}
    </section>
  );
}
