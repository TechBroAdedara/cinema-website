"use client";

import { useGetPromotions } from "@/hooks/promotions";
import { useCinemaLocation } from "./location-context";
import { OfferGridSkeleton } from "./skeletons";

export function OfferList() {
  const { selectedLocation, isLocationsLoading } = useCinemaLocation();
  const {
    promotions: offers,
    isLoading,
    isError,
  } = useGetPromotions(selectedLocation?.id);
  if (isLoading || (isLocationsLoading && !selectedLocation))
    return <OfferGridSkeleton />;
  if (isError)
    return (
      <div className="empty-state">
        Current offers are temporarily unavailable. Please try again.
      </div>
    );
  if (!offers.length)
    return (
      <div className="empty-state">
        There are no active offers at {selectedLocation?.name ?? "this cinema"}{" "}
        right now. Check back for something special.
      </div>
    );
  return (
    <div className="offer-grid">
      {offers.map((offer) => (
        <article className="offer-card" key={offer.id}>
          <span className="offer-card__mark">HC</span>
          <span className="eyebrow">Limited time</span>
          <h2>{offer.name}</h2>
          <p>
            {offer.type === "PERCENTAGE"
              ? `${(offer.value / 100).toLocaleString("en-NG")}% off`
              : `${new Intl.NumberFormat("en-NG", { style: "currency", currency: offer.currency }).format(offer.value / 100)} off`}{" "}
            {offer.minimumAmountMinor
              ? ` · minimum spend ${new Intl.NumberFormat("en-NG", { style: "currency", currency: offer.currency }).format(offer.minimumAmountMinor / 100)}`
              : ""}
          </p>
          <small>
            Valid through{" "}
            {new Intl.DateTimeFormat("en-NG", {
              dateStyle: "long",
              timeZone: selectedLocation?.timezone ?? "Africa/Lagos",
            }).format(new Date(offer.endsAt))}
          </small>
        </article>
      ))}
    </div>
  );
}
