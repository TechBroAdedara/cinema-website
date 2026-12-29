"use client";

import { useState, type MouseEvent } from "react";
import type { ConcessionItem } from "@/hooks/concessions";
import { money } from "./cart-context";
import { ConcessionCartCard } from "./cart-experience";
import {
  ConcessionsMenuContent,
  concessionCategoryLabel,
} from "./concessions-menu";

type Surface = "menu" | "cart";
type Viewport = "desktop" | "mobile";

function blockPreviewLinks(event: MouseEvent<HTMLDivElement>) {
  const target = event.target as HTMLElement | null;
  if (target?.closest("a")) {
    event.preventDefault();
  }
}

export function AdminConcessionPreview({
  item,
  locationName,
  orderingEnabled,
  siblings,
  savedLive = false,
}: {
  item: ConcessionItem;
  locationName: string;
  orderingEnabled: boolean | null;
  siblings: ConcessionItem[];
  savedLive?: boolean;
}) {
  const [surface, setSurface] = useState<Surface>("menu");
  const [viewport, setViewport] = useState<Viewport>("desktop");

  const neighbours = siblings.filter((other) => other.id !== item.id && other.isAvailable);
  const menuItems = [item, ...neighbours].sort((a, b) =>
    a.category === b.category
      ? a.name.localeCompare(b.name)
      : a.category.localeCompare(b.category),
  );

  const notice = getNotice(item, locationName, orderingEnabled);

  return (
    <div className="movie-preview concession-preview">
      <div className="movie-preview__toolbar">
        <div className="movie-preview__title-row">
          <h3>Public website preview</h3>
          <span className="movie-preview__live-pill">Live preview</span>
        </div>
        <div className="movie-preview__controls">
          <div
            className="movie-preview__segmented"
            role="group"
            aria-label="Preview placement"
          >
            {(
              [
                ["menu", "Food & drinks page"],
                ["cart", "Cart ordering"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={surface === value}
                onClick={() => setSurface(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <div
            className="movie-preview__segmented movie-preview__segmented--compact"
            role="group"
            aria-label="Preview screen size"
          >
            {(
              [
                ["desktop", "Desktop"],
                ["mobile", "Mobile"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={viewport === value}
                onClick={() => setViewport(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div
        className={`movie-preview__notice movie-preview__notice--${notice.tone}`}
        role="note"
      >
        <strong>{notice.title}</strong>
        <p>{notice.body}</p>
      </div>

      <div className="movie-preview__url-bar">
        <span>
          Public address:{" "}
          <code>{surface === "menu" ? "/concessions" : "/cart"}</code>
          {locationName ? (
            <>
              {" "}
              · Branch: <strong>{locationName}</strong>
            </>
          ) : null}
        </span>
        {savedLive ? (
          <a href="/concessions" target="_blank" rel="noreferrer">
            Open saved live menu ↗
          </a>
        ) : null}
      </div>

      <div className="movie-preview__viewport">
        <div
          className={`movie-preview-canvas concession-preview-canvas${
            viewport === "mobile" ? " movie-preview-canvas--mobile" : ""
          }`}
          onClickCapture={blockPreviewLinks}
        >
          {surface === "menu" ? (
            <ConcessionsMenuContent
              items={menuItems}
              locationName={locationName || "this cinema"}
              highlightId={item.id}
            />
          ) : (
            <div className="hc-container page-content concession-preview-cart">
              <div className="page-intro">
                <span className="eyebrow">Step 2 of 3</span>
                <h1>Add food &amp; drinks</h1>
                <p>Concessions are optional and collected at your cinema.</p>
              </div>
              <div className="cart-layout concession-preview-cart-layout">
                <section className="cart-main">
                  <h2>Menu at {locationName || "selected cinema"}</h2>
                  <div className="concession-grid">
                    {menuItems.map((entry) =>
                      entry.id === item.id ? (
                        <div
                          key={entry.id}
                          className="concession-preview-highlight"
                        >
                          <ConcessionCartCard
                            item={entry}
                            quantity={0}
                            busy={false}
                            onAdd={() => undefined}
                          />
                        </div>
                      ) : (
                        <ConcessionCartCard
                          key={entry.id}
                          item={entry}
                          quantity={0}
                          busy={false}
                          onAdd={() => undefined}
                        />
                      ),
                    )}
                  </div>
                </section>
                <aside className="cart-sidebar" aria-label="Illustrative cart summary">
                  <h2>Your cart</h2>
                  <div className="concession-preview-cart-lines">
                    <div className="concession-preview-cart-line">
                      <span>2 × Tickets</span>
                      <span>—</span>
                    </div>
                    <div className="concession-preview-cart-line concession-preview-cart-line--accent">
                      <span>
                        1 × {item.name.trim() || "Untitled item"}
                      </span>
                      <strong>{money(item.amountMinor, item.currency)}</strong>
                    </div>
                  </div>
                  <p className="concession-preview-cart-note">
                    Illustrative cart summary showing this item added once.
                  </p>
                  <span className="hc-button hc-button--primary" aria-hidden="true">
                    Review cart
                  </span>
                </aside>
              </div>
            </div>
          )}
          <p className="concession-preview-caption">
            {surface === "menu" ? (
              <>
                Your item has a dashed outline. Use the category tabs above to preview
                filtering — this item belongs under{" "}
                <strong>{concessionCategoryLabel(item.category)}</strong> and{" "}
                <strong>All items</strong>. Surrounding cards are other available items at{" "}
                {locationName || "this branch"}.
              </>
            ) : (
              <>
                This is how the card appears in Step 2 of checkout when guests add food
                &amp; drinks for a screening at {locationName || "this branch"}. On the
                live site, cards only show an image when an image URL is set and show the
                raw category code above the name.
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

function getNotice(
  item: ConcessionItem,
  locationName: string,
  orderingEnabled: boolean | null,
): { tone: "warning" | "live"; title: string; body: string } {
  const branch = locationName || "this cinema";
  if (orderingEnabled === false) {
    return {
      tone: "warning",
      title: `Hidden from guests — online ordering is off at ${branch}`,
      body: `This branch's concession ordering switch is off, so the public menu endpoint returns no items and concession ordering is paused. Enable concession ordering on the Concessions page or in Locations settings for items here to appear publicly.`,
    };
  }
  if (!item.isAvailable) {
    return {
      tone: "warning",
      title: "Hidden from guests (Unavailable)",
      body: `"Available for ordering" is switched off, so guests won't see this item on the Food & drinks page or in cart ordering. This preview shows how it will look once enabled and saved.`,
    };
  }
  if (item.stockLimit === 0) {
    return {
      tone: "warning",
      title: "Listed on the menu, but sold out (stock limit is 0)",
      body: "The card still appears with its price, but guests cannot add it to a booking because the stock limit is 0. Raise the stock limit or leave it blank for unlimited stock.",
    };
  }
  return {
    tone: "live",
    title: "Visible on the public menu",
    body: `Appears under ${concessionCategoryLabel(item.category)} on the Food & drinks page and in cart ordering for guests whose selected cinema is ${branch}, once saved. Visitors' header cinema selector controls which branch's menu they see.`,
  };
}
