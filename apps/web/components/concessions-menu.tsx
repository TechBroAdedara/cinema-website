"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { useGetConcessions, type ConcessionCategory, type ConcessionItem } from "@/hooks/concessions";
import { useCinemaLocation } from "./location-context";

const categories: { value: ConcessionCategory; label: string }[] = [
  { value: "POPCORN", label: "Popcorn" },
  { value: "DRINK", label: "Drinks" },
  { value: "SNACK", label: "Snacks" },
  { value: "COMBO", label: "Combos" },
  { value: "OTHER", label: "Other" },
];

export const CONCESSION_CATEGORIES = categories;

export function concessionCategoryLabel(category: string) {
  return categories.find((entry) => entry.value === category)?.label ?? category;
}

const tabs = [{ value: "ALL", label: "All items" }, ...categories] as const;
type MenuTab = ConcessionCategory | "ALL";

const productPhotos: Record<string, string> = {
  "DEMO-POP": "classic-popcorn",
  "DEMO-POP-L": "large-popcorn",
  "DEMO-POP-C": "caramel-popcorn",
  "DEMO-DRINK": "fountain-drink",
  "DEMO-WATER": "bottled-water",
  "DEMO-JUICE": "fruit-juice",
  "DEMO-NACHOS": "nachos",
  "DEMO-HOTDOG": "hot-dog",
  "DEMO-COMBO": "movie-combo",
  "DEMO-DOUBLE": "double-combo",
};

const categoryPhotos: Record<ConcessionCategory, string> = {
  POPCORN: "classic-popcorn", DRINK: "fountain-drink", SNACK: "nachos",
  COMBO: "movie-combo", OTHER: "movie-combo",
};

function fallbackPhoto(item: Pick<ConcessionItem, "sku" | "category">) {
  return `/concessions/${productPhotos[item.sku] ?? categoryPhotos[item.category]}.jpg`;
}

export const concessionFallbackPhoto = fallbackPhoto;

export function ConcessionMenuCard({ item }: { item: ConcessionItem }) {
  return (
    <article className="concession-card">
      <img
        src={item.imageUrl || fallbackPhoto(item)}
        alt={`${item.name} concession`}
        loading="lazy"
        onError={(event) => {
          const fallback = fallbackPhoto(item);
          if (event.currentTarget.getAttribute("src") !== fallback) event.currentTarget.src = fallback;
        }}
      />
      <div className="concession-card__body">
        <span className="eyebrow">
          {concessionCategoryLabel(item.category)}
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
  );
}

export function ConcessionsMenuContent({
  items: allItems,
  locationName,
  highlightId,
  loading = false,
  error = "",
  onRetry,
}: {
  items: ConcessionItem[];
  locationName: string | null;
  highlightId?: string;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
}) {
  const [category, setCategory] = useState<MenuTab>("ALL");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (index + tabs.length - 1) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    setCategory(tabs[next].value);
    tabRefs.current[next]?.focus();
  }
  const items = allItems.filter(
    (item) => category === "ALL" || item.category === category,
  );

  return (
    <main className="hc-container page-content">
      <div className="page-intro">
        <span className="eyebrow">At the concession stand</span>
        <h1>Food &amp; drinks</h1>
        <p>
          {locationName
            ? `Explore the menu at ${locationName}.`
            : "Choose a cinema to explore its menu."}
        </p>
      </div>
      <div className="concession-filters" role="tablist" aria-label="Menu categories">
        {tabs.map((entry, index) => (
          <button
            key={entry.value}
            ref={(element) => { tabRefs.current[index] = element; }}
            id={`concession-tab-${entry.value}`}
            role="tab"
            type="button"
            className="hc-button"
            aria-selected={category === entry.value}
            aria-controls="concession-panel"
            tabIndex={category === entry.value ? 0 : -1}
            onKeyDown={(event) => handleTabKey(event, index)}
            onClick={() => setCategory(entry.value)}
          >
            {entry.label}
          </button>
        ))}
      </div>
      <div id="concession-panel" role="tabpanel" aria-labelledby={`concession-tab-${category}`} tabIndex={0}>
      {loading ? (
        <p role="status">Loading the menu…</p>
      ) : !locationName ? (
        <p>No cinema is currently selected.</p>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          <button className="hc-button" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : !items.length ? (
        <p>No items are currently available in this category.</p>
      ) : (
        <div className="concession-grid">
          {items.map((item) =>
            highlightId && item.id === highlightId ? (
              <div key={item.id} className="concession-preview-highlight">
                <ConcessionMenuCard item={item} />
              </div>
            ) : (
              <ConcessionMenuCard key={item.id} item={item} />
            ),
          )}
        </div>
      )}
      </div>
    </main>
  );
}

export function ConcessionsMenu() {
  const { selectedLocation, isLocationsLoading } = useCinemaLocation();
  const menu = useGetConcessions(selectedLocation?.id);

  return (
    <ConcessionsMenuContent
      items={menu.data ?? []}
      locationName={selectedLocation?.name ?? null}
      loading={isLocationsLoading || Boolean(selectedLocation && menu.isLoading)}
      error={menu.isError ? "Unable to load the menu." : ""}
      onRetry={() => void menu.refetch()}
    />
  );
}
