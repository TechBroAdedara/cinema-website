"use client";

import { useState } from "react";
import { useGetConcessions, type ConcessionCategory } from "@/hooks/concessions";
import { useCinemaLocation } from "./location-context";

const categories: { value: ConcessionCategory; label: string }[] = [
  { value: "POPCORN", label: "Popcorn" },
  { value: "DRINK", label: "Drinks" },
  { value: "SNACK", label: "Snacks" },
  { value: "COMBO", label: "Combos" },
  { value: "OTHER", label: "Other" },
];

export function ConcessionsMenu() {
  const { selectedLocation, isLocationsLoading } = useCinemaLocation();
  const menu = useGetConcessions(selectedLocation?.id);
  const [category, setCategory] = useState<ConcessionCategory | "ALL">("ALL");
  const items = (menu.data ?? []).filter(
    (item) => category === "ALL" || item.category === category,
  );

  return (
    <main className="hc-container page-content">
      <div className="page-intro">
        <span className="eyebrow">At the concession stand</span>
        <h1>Food &amp; drinks</h1>
        <p>
          {selectedLocation
            ? `Explore the menu at ${selectedLocation.name}.`
            : "Choose a cinema to explore its menu."}
        </p>
      </div>
      <div className="concession-filters" aria-label="Menu categories">
        {[{ value: "ALL", label: "All items" }, ...categories].map((entry) => (
          <button
            key={entry.value}
            type="button"
            className="hc-button"
            aria-pressed={category === entry.value}
            onClick={() => setCategory(entry.value as ConcessionCategory | "ALL")}
          >
            {entry.label}
          </button>
        ))}
      </div>
      {isLocationsLoading || (selectedLocation && menu.isLoading) ? (
        <p role="status">Loading the menu…</p>
      ) : !selectedLocation ? (
        <p>No cinema is currently selected.</p>
      ) : menu.isError ? (
        <div role="alert">
          <p>Unable to load the menu.</p>
          <button className="hc-button" onClick={() => void menu.refetch()}>
            Try again
          </button>
        </div>
      ) : !items.length ? (
        <p>No items are currently available in this category.</p>
      ) : (
        <div className="concession-grid">
          {items.map((item) => (
            <article className="concession-card" key={item.id}>
              {item.imageUrl && <img src={item.imageUrl} alt="" loading="lazy" />}
              <div className="concession-card__body">
                <span className="eyebrow">
                  {categories.find((entry) => entry.value === item.category)?.label}
                </span>
                <h2>{item.name}</h2>
                {item.description && <p>{item.description}</p>}
                <strong>
                  {new Intl.NumberFormat("en-NG", {
                    style: "currency",
                    currency: item.currency,
                  }).format(item.amountMinor / 100)}
                </strong>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
