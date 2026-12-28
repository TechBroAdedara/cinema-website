"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ShowtimeList } from "@/components/showtime-list";
import { CinemaDetailSkeleton } from "@/components/skeletons";
import { useGetLocations } from "@/hooks/locations";

export default function CinemaDetailPage() {
  const { branchCode } = useParams<{ branchCode: string }>();
  const { locations, isLoading, isError } = useGetLocations();
  const location = locations.find(
    (item) => item.branchCode.toLowerCase() === branchCode.toLowerCase(),
  );
  if (isLoading) return <CinemaDetailSkeleton />;
  if (isError || !location)
    return (
      <main className="hc-container page-content">
        <div className="empty-state">
          This Heritage Cinema location could not be found.
          <p>
            <Link href="/cinemas">Browse all locations</Link>
          </p>
        </div>
      </main>
    );

  const destination =
    location.latitude && location.longitude
      ? `${location.latitude},${location.longitude}`
      : `${location.streetAddress}, ${location.city}, ${location.state}`;
  return (
    <main>
      <section className="location-hero">
        <div className="hc-container">
          <Link className="back-link" href="/cinemas">
            ← All Heritage locations
          </Link>
          <span className="eyebrow">
            {location.city}, {location.state}
          </span>
          <h1>{location.name}</h1>
          <p>
            {location.description ??
              "A welcoming place to catch the latest stories at Heritage Cinema."}
          </p>
          <div className="location-meta">
            <span>
              {location.streetAddress}, {location.city}
            </span>
            <span>{location.phone}</span>
            <a
              className="text-link"
              href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`}
              target="_blank"
              rel="noreferrer"
            >
              Get directions ↗
            </a>
          </div>
        </div>
      </section>
      <section className="hc-container section-block">
        <div className="section-heading">
          <div>
            <span className="eyebrow">At this cinema</span>
            <h2>Upcoming sessions</h2>
          </div>
          <span className="selected-cinema-note">
            Choose a time to continue
          </span>
        </div>
        <ShowtimeList locationId={location.id} />
      </section>
      <section className="hc-container location-contact">
        <div>
          <span className="eyebrow">Plan your visit</span>
          <h2>We’ll see you soon.</h2>
        </div>
        <p>
          {location.streetAddress}
          <br />
          {location.city}, {location.state} {location.postalCode}
        </p>
        <div>
          <a className="text-link" href={`tel:${location.phone}`}>
            {location.phone}
          </a>
          <br />
          <a className="text-link" href={`mailto:${location.email}`}>
            {location.email}
          </a>
        </div>
      </section>
    </main>
  );
}
