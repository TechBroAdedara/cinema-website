"use client";

import { useEffect, useMemo, useState } from "react";
import type { ConcessionItem } from "@/hooks/concessions";
import { apiRequest } from "@/lib/api";
import { useAdmin } from "./admin-context";
import { formatMoney, useAdminQuery } from "./admin-ui";
import { concessionCategoryLabel, concessionFallbackPhoto } from "./concessions-menu";

type SyncTargetResult = {
  locationId: string;
  name: string;
  branchCode: string;
  currency: string;
  currencyMismatch: boolean;
  created: number;
  updated: number;
  skipped: number;
};

type SyncResult = {
  sourceLocationId: string;
  sourceName: string;
  mode: "upsert" | "create-only";
  itemCount: number;
  totals: { created: number; updated: number; skipped: number };
  targets: SyncTargetResult[];
};

function useDialogKeys(open: boolean, busy: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, busy, onClose]);
}

export function DeleteConcessionDialog({
  item,
  branchName,
  busy,
  onCancel,
  onConfirm,
}: {
  item: ConcessionItem;
  branchName: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useDialogKeys(true, busy, onCancel);

  return (
    <div
      className="admin-dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div
        className="admin-dialog concession-confirm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="concession-delete-title"
      >
        <header className="admin-dialog__header">
          <h2 id="concession-delete-title">Delete concession item?</h2>
          <button type="button" onClick={onCancel} disabled={busy} aria-label="Close dialog">
            ×
          </button>
        </header>
        <div className="admin-dialog__body">
          <div className="concession-confirm-item">
            <img
              src={item.imageUrl || concessionFallbackPhoto(item)}
              alt=""
              onError={(event) => {
                const fallback = concessionFallbackPhoto(item);
                if (event.currentTarget.getAttribute("src") !== fallback) {
                  event.currentTarget.src = fallback;
                }
              }}
            />
            <div>
              <strong>{item.name}</strong>
              <span>
                {item.sku} · {concessionCategoryLabel(item.category)} ·{" "}
                {formatMoney(item.amountMinor, item.currency)}
              </span>
              <span>Branch: {branchName}</span>
            </div>
          </div>
          <p className="concession-dialog-copy">
            This removes <strong>{item.name}</strong> from the{" "}
            <strong>{branchName}</strong> menu and removes it from open guest carts.
          </p>
          <p className="concession-dialog-copy concession-dialog-copy--muted">
            If guests have already ordered or reserved this item, it will be retired
            (marked unavailable and hidden from the menu) instead of permanently
            erased, so past receipts and stock records stay intact. You can re-add it
            later with the same name and a new SKU, or re-enable it if retired.
          </p>
          <div className="concession-dialog-actions">
            <button
              type="button"
              className="hc-button"
              onClick={onCancel}
              disabled={busy}
            >
              Cancel
            </button>
            <button
              type="button"
              className="hc-button hc-button--danger"
              onClick={onConfirm}
              disabled={busy}
            >
              {busy ? "Deleting…" : "Delete item"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SyncConcessionsDialog({
  initialSourceId,
  canManageAt,
  onClose,
  onSynced,
}: {
  initialSourceId: string;
  canManageAt: (locationId: string) => boolean;
  onClose: () => void;
  onSynced: () => void;
}) {
  const { locations, notify } = useAdmin();
  const [sourceId, setSourceId] = useState(initialSourceId || locations[0]?.id || "");
  const [targetIds, setTargetIds] = useState<string[]>(() =>
    locations
      .filter((loc) => loc.id !== (initialSourceId || locations[0]?.id) && canManageAt(loc.id))
      .map((loc) => loc.id),
  );
  const [itemScope, setItemScope] = useState<"all" | "selected">("all");
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [mode, setMode] = useState<"upsert" | "create-only">("upsert");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SyncResult | null>(null);

  useDialogKeys(true, busy, onClose);

  const sourceQuery = useAdminQuery<ConcessionItem[]>(
    sourceId ? `/concessions?locationId=${encodeURIComponent(sourceId)}` : null,
  );

  const sourceBranch = locations.find((loc) => loc.id === sourceId);
  const sourceCurrency = sourceBranch?.currency || "NGN";
  const targetBranches = useMemo(
    () => locations.filter((loc) => loc.id !== sourceId),
    [locations, sourceId],
  );
  const selectedTargets = targetBranches.filter(
    (loc) => targetIds.includes(loc.id) && canManageAt(loc.id),
  );
  const currencyMismatchTargets = selectedTargets.filter(
    (loc) => (loc.currency || "NGN") !== sourceCurrency,
  );

  function changeSource(nextSourceId: string) {
    setSourceId(nextSourceId);
    setSelectedItemIds([]);
    setItemScope("all");
    setError("");
    setTargetIds((old) =>
      locations
        .filter((loc) => loc.id !== nextSourceId && canManageAt(loc.id))
        .map((loc) => loc.id)
        .filter((id) => old.includes(id)),
    );
  }

  function toggleTarget(id: string) {
    setTargetIds((old) =>
      old.includes(id) ? old.filter((entry) => entry !== id) : [...old, id],
    );
  }

  function toggleItem(id: string) {
    setSelectedItemIds((old) =>
      old.includes(id) ? old.filter((entry) => entry !== id) : [...old, id],
    );
  }

  async function runSync() {
    if (busy) return;
    if (!selectedTargets.length) {
      setError("Choose at least one target branch where you can manage concessions.");
      return;
    }
    const itemIds =
      itemScope === "selected"
        ? (sourceQuery.data ?? [])
            .map((item) => item.id)
            .filter((id) => selectedItemIds.includes(id))
        : undefined;
    if (itemIds && !itemIds.length) {
      setError("Select at least one item to sync, or switch to all items.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const synced = await apiRequest<SyncResult>("/concessions/sync", {
        method: "POST",
        body: JSON.stringify({
          locationId: sourceId,
          targetLocationIds: selectedTargets.map((loc) => loc.id),
          ...(itemIds ? { itemIds } : {}),
          mode,
        }),
      });
      setResult(synced);
      onSynced();
      notify(
        `Menu synced to ${synced.targets.length} ${synced.targets.length === 1 ? "branch" : "branches"}: ${synced.totals.created} added, ${synced.totals.updated} updated${synced.totals.skipped ? `, ${synced.totals.skipped} skipped` : ""}.`,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to sync menu.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="admin-dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        className="admin-dialog concession-sync-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="concession-sync-title"
      >
        <header className="admin-dialog__header">
          <h2 id="concession-sync-title">Sync menu to other branches</h2>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close dialog">
            ×
          </button>
        </header>

        {result ? (
          <div className="admin-dialog__body">
            <div className="concession-sync-success" role="status">
              <strong>Sync complete</strong>
              <p>
                Synced <strong>{result.itemCount}</strong> {result.itemCount === 1 ? "item" : "items"} from{" "}
                <strong>{result.sourceName}</strong> to{" "}
                <strong>{result.targets.length}</strong>{" "}
                {result.targets.length === 1 ? "branch" : "branches"}.
              </p>
            </div>
            <div className="concession-sync-results">
              {result.targets.map((entry) => (
                <div key={entry.locationId} className="concession-sync-result-row">
                  <div>
                    <strong>
                      {entry.name} ({entry.branchCode})
                    </strong>
                    {entry.currencyMismatch ? (
                      <span className="concession-field-warning">
                        Prices copied in {entry.currency} — source currency differs
                      </span>
                    ) : null}
                  </div>
                  <span className="concession-sync-counts">
                    <span className="concession-count-pill concession-count-pill--created">
                      +{entry.created} added
                    </span>
                    <span className="concession-count-pill concession-count-pill--updated">
                      {entry.updated} updated
                    </span>
                    {entry.skipped ? (
                      <span className="concession-count-pill concession-count-pill--skipped">
                        {entry.skipped} skipped
                      </span>
                    ) : null}
                  </span>
                </div>
              ))}
            </div>
            <div className="concession-dialog-actions">
              <button type="button" className="hc-button hc-button--primary" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="admin-dialog__body concession-sync-body">
            <p className="concession-dialog-copy concession-dialog-copy--muted">
              Items are matched across branches by <strong>SKU</strong>. Items at target
              branches with SKUs not in your selection are never deleted.
            </p>

            {error ? (
              <p role="alert" className="movie-form-alert">
                {error}
              </p>
            ) : null}

            <div className="movie-field">
              <label htmlFor="concession-sync-source">
                Source branch (copy from)
              </label>
              <select
                id="concession-sync-source"
                value={sourceId}
                onChange={(event) => changeSource(event.target.value)}
                disabled={busy}
              >
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} ({loc.branchCode}) — {loc.currency || "NGN"}
                  </option>
                ))}
              </select>
            </div>

            <div className="movie-field">
              <div className="concession-field-label-row">
                <span className="concession-field-label">Target branches (copy to)</span>
                {targetBranches.some((loc) => canManageAt(loc.id)) ? (
                  <button
                    type="button"
                    className="movie-field__link-btn"
                    disabled={busy}
                    onClick={() => {
                      const eligible = targetBranches
                        .filter((loc) => canManageAt(loc.id))
                        .map((loc) => loc.id);
                      setTargetIds(
                        eligible.every((id) => targetIds.includes(id)) ? [] : eligible,
                      );
                    }}
                  >
                    {targetBranches
                      .filter((loc) => canManageAt(loc.id))
                      .every((loc) => targetIds.includes(loc.id))
                      ? "Clear all"
                      : "Select all available"}
                  </button>
                ) : null}
              </div>
              {targetBranches.length === 0 ? (
                <p className="concession-dialog-copy concession-dialog-copy--muted">
                  There are no other cinema branches to sync to.
                </p>
              ) : (
                <div className="concession-check-list">
                  {targetBranches.map((loc) => {
                    const allowed = canManageAt(loc.id);
                    const checked = targetIds.includes(loc.id);
                    const mismatch = (loc.currency || "NGN") !== sourceCurrency;
                    return (
                      <label
                        key={loc.id}
                        className={`concession-check-row${!allowed ? " concession-check-row--disabled" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!allowed || busy}
                          onChange={() => toggleTarget(loc.id)}
                        />
                        <span className="concession-check-row__text">
                          <strong>
                            {loc.name} ({loc.branchCode})
                          </strong>
                          <span>
                            Currency: {loc.currency || "NGN"}
                            {mismatch ? " (differs from source)" : ""}
                            {loc.concessionOrderingEnabled === false
                              ? " · Online ordering currently off"
                              : ""}
                            {!allowed ? " · You lack permission to edit concessions here" : ""}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {currencyMismatchTargets.length ? (
              <p className="concession-editor-ordering-warning" role="note">
                Currency mismatch: {currencyMismatchTargets.map((loc) => loc.name).join(", ")}{" "}
                use a different currency from the source ({sourceCurrency}). Amounts are
                copied as numbers and displayed in each branch&apos;s own currency — review
                prices at those branches after syncing.
              </p>
            ) : null}

            <fieldset className="concession-fieldset" disabled={busy}>
              <legend>How to handle items that already exist at target branches</legend>
              <label className="concession-radio-row">
                <input
                  type="radio"
                  name="concession-sync-mode"
                  checked={mode === "upsert"}
                  onChange={() => setMode("upsert")}
                />
                <span>
                  <strong>Update existing &amp; add missing (recommended)</strong>
                  <span>
                    Matching SKUs get the source name, price, category, photo, availability
                    and stock limit. New SKUs are added.
                  </span>
                </span>
              </label>
              <label className="concession-radio-row">
                <input
                  type="radio"
                  name="concession-sync-mode"
                  checked={mode === "create-only"}
                  onChange={() => setMode("create-only")}
                />
                <span>
                  <strong>Only add missing items</strong>
                  <span>
                    Adds new SKUs only. Items that already exist at a target branch are
                    skipped, keeping that branch&apos;s prices and settings.
                  </span>
                </span>
              </label>
            </fieldset>

            <div className="movie-field">
              <div className="concession-field-label-row">
                <span className="concession-field-label">Items to sync</span>
                {sourceQuery.data?.length ? (
                  <div className="concession-inline-actions">
                    <button
                      type="button"
                      className="genre-chip"
                      aria-pressed={itemScope === "all"}
                      onClick={() => setItemScope("all")}
                      disabled={busy}
                    >
                      All ({sourceQuery.data.length})
                    </button>
                    <button
                      type="button"
                      className="genre-chip"
                      aria-pressed={itemScope === "selected"}
                      onClick={() => {
                        if (itemScope !== "selected") {
                          setSelectedItemIds(sourceQuery.data!.map((item) => item.id));
                        }
                        setItemScope("selected");
                      }}
                      disabled={busy}
                    >
                      Choose specific items
                    </button>
                  </div>
                ) : null}
              </div>

              {sourceQuery.loading ? (
                <p className="concession-dialog-copy concession-dialog-copy--muted">
                  Loading source menu…
                </p>
              ) : sourceQuery.error ? (
                <p role="alert" className="movie-field__error">
                  {sourceQuery.error}
                </p>
              ) : !sourceQuery.data?.length ? (
                <p className="concession-dialog-copy concession-dialog-copy--muted">
                  This branch has no concession items to sync yet. Add items first, then
                  sync them to other branches.
                </p>
              ) : itemScope === "all" ? (
                <p className="concession-dialog-copy concession-dialog-copy--muted">
                  All {sourceQuery.data.length} items at {sourceBranch?.name || "source"} will
                  be included.
                </p>
              ) : (
                <>
                  <div className="concession-inline-actions concession-inline-actions--spaced">
                    <button
                      type="button"
                      className="movie-field__link-btn"
                      onClick={() =>
                        setSelectedItemIds(sourceQuery.data!.map((item) => item.id))
                      }
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      className="movie-field__link-btn"
                      onClick={() => setSelectedItemIds([])}
                    >
                      Clear selection
                    </button>
                    <span className="concession-selection-count">
                      {selectedItemIds.length} selected
                    </span>
                  </div>
                  <div className="concession-check-list concession-check-list--items">
                    {sourceQuery.data.map((item) => (
                      <label key={item.id} className="concession-check-row">
                        <input
                          type="checkbox"
                          checked={selectedItemIds.includes(item.id)}
                          disabled={busy}
                          onChange={() => toggleItem(item.id)}
                        />
                        <span className="concession-check-row__text">
                          <strong>{item.name}</strong>
                          <span>
                            {item.sku} · {concessionCategoryLabel(item.category)} ·{" "}
                            {formatMoney(item.amountMinor, item.currency)}
                            {!item.isAvailable ? " · Unavailable" : ""}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="concession-dialog-actions">
              <button type="button" className="hc-button" onClick={onClose} disabled={busy}>
                Cancel
              </button>
              <button
                type="button"
                className="hc-button hc-button--primary"
                onClick={() => void runSync()}
                disabled={
                  busy ||
                  sourceQuery.loading ||
                  !sourceQuery.data?.length ||
                  !selectedTargets.length
                }
              >
                {busy
                  ? "Syncing…"
                  : `Sync to ${selectedTargets.length} ${selectedTargets.length === 1 ? "branch" : "branches"}`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
