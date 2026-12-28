"use client";

import Link from "next/link";
import { useGetPromotions } from "@/hooks/promotions";
import { useCinemaLocation } from "./location-context";
import { OfferStripSkeleton } from "./skeletons";

export function OfferStrip() {
  const { selectedLocation, isLocationsLoading } = useCinemaLocation();
  const { promotions: offers, isLoading } = useGetPromotions(
    selectedLocation?.id,
  );
  const count = offers.length;
  if (isLoading || (isLocationsLoading && !count))
    return <OfferStripSkeleton />;
  if (!count) return null;
  return (
    <section className="offer-strip">
      <div className="hc-container offer-strip__inner">
        <div>
          <span className="eyebrow">A little something extra</span>
          <h2>Make your next visit special.</h2>
          <p>{offers[0].name}</p>
        </div>
        <Link className="hc-button hc-button--secondary" href="/offers">
          View offers <span aria-hidden="true">↗</span>
        </Link>
        <div className="offer-count">
          {String(count).padStart(2, "0")} <small>offers to explore</small>
        </div>
      </div>
    </section>
  );
}
