"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ConcessionCategory, ConcessionItem } from "@/hooks/concessions";
import { apiRequest } from "@/lib/api";
import { useAdmin } from "./admin-context";
import { AdminState, formatMoney, useAdminQuery } from "./admin-ui";
import { AdminConcessionEditor } from "./admin-concession-editor";
import {
  DeleteConcessionDialog,
  SyncConcessionsDialog,
} from "./admin-concession-dialogs";
import {
  CONCESSION_CATEGORIES,
  concessionCategoryLabel,
  concessionFallbackPhoto,
} from "./concessions-menu";

type EditorRow = Record<string, unknown> & { id: string };

export function AdminConcessions() {
  const { locationId, setLocationId, locations, principal, loading, notify } =
    useAdmin();

  useEffect(() => {
    if (!loading && locations.length > 0 && !locationId) {
      setLocationId(locations[0].id);
    }
  }, [loading, locations, locationId, setLocationId]);

  const branchId = locationId || locations[0]?.id || "";
  const selectedBranch = useMemo(
    () => locations.find((loc) => loc.id === branchId),
    [locations, branchId],
  );

  const [orderingOverrides, setOrderingOverrides] = useState<
    Record<string, boolean>
  >({});
  const orderingEnabled =
    branchId in orderingOverrides
      ? orderingOverrides[branchId]
      : selectedBranch?.concessionOrderingEnabled;

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<
    ConcessionCategory | "ALL"
  >("ALL");
  const [availabilityFilter, setAvailabilityFilter] = useState<
    "ALL" | "AVAILABLE" | "UNAVAILABLE"
  >("ALL");

  const [editing, setEditing] = useState<EditorRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<ConcessionItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [rowBusyId, setRowBusyId] = useState("");
  const [orderingBusy, setOrderingBusy] = useState(false);

  const itemsQuery = useAdminQuery<ConcessionItem[]>(
    branchId ? `/concessions?locationId=${encodeURIComponent(branchId)}` : null,
  );
  const allItems = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data]);

  const canManageAt = useCallback(
    (targetId: string): boolean => {
      if (!principal || !targetId) return false;
      if (principal.isSuperAdmin) return true;
      if (!principal.locationIds.includes(targetId)) return false;
      if (
        principal.locationDeniedPermissions[targetId]?.includes(
          "locations.update",
        )
      ) {
        return false;
      }
      return Boolean(
        principal.permissions.includes("locations.update") ||
          principal.locationPermissions[targetId]?.includes("locations.update"),
      );
    },
    [principal],
  );

  const canManageBranch = canManageAt(branchId);
  const canManageAnywhere = locations.some((loc) => canManageAt(loc.id));

  const filteredItems = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return allItems.filter((item) => {
      if (categoryFilter !== "ALL" && item.category !== categoryFilter) {
        return false;
      }
      if (availabilityFilter === "AVAILABLE" && !item.isAvailable) return false;
      if (availabilityFilter === "UNAVAILABLE" && item.isAvailable) return false;
      if (!needle) return true;
      return (
        item.name.toLowerCase().includes(needle) ||
        item.sku.toLowerCase().includes(needle) ||
        (item.description ?? "").toLowerCase().includes(needle)
      );
    });
  }, [allItems, search, categoryFilter, availabilityFilter]);

  const availableCount = allItems.filter((item) => item.isAvailable).length;
  const filtersActive =
    Boolean(search.trim()) ||
    categoryFilter !== "ALL" ||
    availabilityFilter !== "ALL";

  function clearFilters() {
    setSearch("");
    setCategoryFilter("ALL");
    setAvailabilityFilter("ALL");
  }

  async function toggleItemAvailability(item: ConcessionItem) {
    if (rowBusyId) return;
    setRowBusyId(item.id);
    try {
      await apiRequest(
        `/concessions/${encodeURIComponent(item.id)}?locationId=${encodeURIComponent(item.locationId)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ isAvailable: !item.isAvailable }),
        },
      );
      notify(
        item.isAvailable
          ? `"${item.name}" hidden from the public menu.`
          : `"${item.name}" is now available for ordering.`,
      );
      itemsQuery.reload();
    } catch (cause) {
      notify(
        cause instanceof Error ? cause.message : "Unable to update availability.",
        "error",
      );
    } finally {
      setRowBusyId("");
    }
  }

  async function confirmDelete() {
    if (!deleting || deleteBusy) return;
    setDeleteBusy(true);
    try {
      const result = await apiRequest<{
        id: string;
        deleted: boolean;
        archived: boolean;
      }>(
        `/concessions/${encodeURIComponent(deleting.id)}?locationId=${encodeURIComponent(deleting.locationId)}`,
        { method: "DELETE" },
      );
      if (result.deleted) {
        notify(`"${deleting.name}" deleted from this branch's menu.`);
      } else {
        notify(
          `"${deleting.name}" is referenced by past orders or reservations, so it was retired (marked unavailable and removed from the menu) rather than permanently erased.`,
        );
      }
      setDeleting(null);
      itemsQuery.reload();
    } catch (cause) {
      notify(
        cause instanceof Error ? cause.message : "Unable to delete item.",
        "error",
      );
    } finally {
      setDeleteBusy(false);
    }
  }

  async function toggleBranchOrdering() {
    if (!selectedBranch || typeof orderingEnabled !== "boolean" || orderingBusy) {
      return;
    }
    const nextEnabled = !orderingEnabled;
    if (
      !nextEnabled &&
      !window.confirm(
        `Turn off online concession ordering at ${selectedBranch.name}? Guests won't see any food & drinks items at this branch until you turn it back on.`,
      )
    ) {
      return;
    }
    setOrderingBusy(true);
    try {
      await apiRequest(`/locations/${encodeURIComponent(branchId)}`, {
        method: "PATCH",
        body: JSON.stringify({ concessionOrderingEnabled: nextEnabled }),
      });
      setOrderingOverrides((old) => ({ ...old, [branchId]: nextEnabled }));
      notify(
        nextEnabled
          ? `Online concession ordering enabled at ${selectedBranch.name}.`
          : `Online concession ordering paused at ${selectedBranch.name}.`,
      );
    } catch (cause) {
      notify(
        cause instanceof Error
          ? cause.message
          : "Unable to update branch concession ordering.",
        "error",
      );
    } finally {
      setOrderingBusy(false);
    }
  }

  return (
    <section className="admin-page concession-admin">
      <div className="admin-page__heading concession-admin-heading">
        <div>
          <h1>Concessions</h1>
          <p className="concession-admin-subtitle">
            Manage food &amp; drinks menus per cinema, preview cards live, and copy
            menus across branches.
          </p>
        </div>
        <div className="concession-heading-actions">
          {canManageAnywhere ? (
            <button
              type="button"
              className="hc-button"
              onClick={() => setSyncOpen(true)}
            >
              Sync menu to other branches
            </button>
          ) : null}
          {canManageBranch ? (
            <button
              type="button"
              className="hc-button hc-button--primary"
              onClick={() => setEditing("new")}
            >
              Add item
            </button>
          ) : null}
        </div>
      </div>

      <div className="concession-branch-bar">
        <label className="hc-field concession-branch-picker">
          <span>Cinema branch</span>
          <select
            value={branchId}
            onChange={(event) => setLocationId(event.target.value)}
            aria-label="Concession menu branch"
          >
            {!branchId ? <option value="">Select a cinema…</option> : null}
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name} ({loc.branchCode})
              </option>
            ))}
          </select>
        </label>

        {selectedBranch ? (
          <div className="concession-ordering-status">
            <div>
              <span className="concession-ordering-status__label">
                Online concession ordering
              </span>
              <span
                className={`admin-status-pill ${
                  orderingEnabled === false
                    ? "admin-status-pill--archived"
                    : orderingEnabled === true
                      ? "admin-status-pill--now_showing"
                      : "admin-status-pill--draft"
                }`}
              >
                {orderingEnabled === false
                  ? "Off — menu hidden from guests"
                  : orderingEnabled === true
                    ? "On — live for guests"
                    : "Unknown"}
              </span>
            </div>
            {typeof orderingEnabled === "boolean" && canManageBranch ? (
              <button
                type="button"
                className="hc-button"
                onClick={() => void toggleBranchOrdering()}
                disabled={orderingBusy}
              >
                {orderingBusy
                  ? "Updating…"
                  : orderingEnabled
                    ? "Turn off branch ordering"
                    : "Enable branch ordering"}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {orderingEnabled === false && selectedBranch ? (
        <p className="concession-editor-ordering-warning concession-branch-alert" role="status">
          Guests currently cannot see or order any food &amp; drinks at{" "}
          <strong>{selectedBranch.name}</strong>, even for items marked
          &ldquo;Available&rdquo;. Enable branch ordering above when you&apos;re ready
          to go live.
        </p>
      ) : null}

      {!loading && !locations.length ? (
        <p className="admin-state">
          No cinema branches are available for your account.
        </p>
      ) : (
        <>
          <div className="concession-filters-bar">
            <label className="hc-field concession-search-field">
              <span>Search menu</span>
              <input
                type="search"
                placeholder="Search by name, SKU or description…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <label className="hc-field">
              <span>Category</span>
              <select
                value={categoryFilter}
                onChange={(event) =>
                  setCategoryFilter(event.target.value as ConcessionCategory | "ALL")
                }
              >
                <option value="ALL">All categories</option>
                {CONCESSION_CATEGORIES.map((entry) => (
                  <option key={entry.value} value={entry.value}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="hc-field">
              <span>Availability</span>
              <select
                value={availabilityFilter}
                onChange={(event) =>
                  setAvailabilityFilter(
                    event.target.value as "ALL" | "AVAILABLE" | "UNAVAILABLE",
                  )
                }
              >
                <option value="ALL">All items</option>
                <option value="AVAILABLE">Available only</option>
                <option value="UNAVAILABLE">Unavailable only</option>
              </select>
            </label>
            {filtersActive ? (
              <div className="concession-clear-filters">
                <button
                  type="button"
                  className="movie-field__link-btn"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              </div>
            ) : null}
          </div>

          {allItems.length ? (
            <p className="concession-list-summary">
              Showing <strong>{filteredItems.length}</strong> of{" "}
              <strong>{allItems.length}</strong> items · {availableCount} available
              {selectedBranch ? ` at ${selectedBranch.name}` : ""}
            </p>
          ) : null}

          <AdminState
            loading={itemsQuery.loading}
            error={itemsQuery.error}
            empty={false}
          >
            {!allItems.length ? (
              <div className="concession-empty-state">
                <h2>No concession items at this branch yet</h2>
                <p>
                  Add your first food or drink item, or copy an existing menu from
                  another branch using Sync menu.
                </p>
                {canManageBranch ? (
                  <div className="concession-heading-actions">
                    <button
                      type="button"
                      className="hc-button hc-button--primary"
                      onClick={() => setEditing("new")}
                    >
                      Add first item
                    </button>
                    {locations.length > 1 && canManageAnywhere ? (
                      <button
                        type="button"
                        className="hc-button"
                        onClick={() => setSyncOpen(true)}
                      >
                        Sync from another branch
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : !filteredItems.length ? (
              <div className="concession-empty-state">
                <h2>No items match your filters</h2>
                <p>Try a different search term, category or availability filter.</p>
                <button
                  type="button"
                  className="hc-button"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table concession-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Stock limit</th>
                      <th>Status</th>
                      {canManageBranch ? <th>Actions</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map((item) => {
                      const rowBusy = rowBusyId === item.id;
                      const soldOut = item.stockLimit === 0;
                      return (
                        <tr key={item.id} className={rowBusy ? "concession-row--busy" : undefined}>
                          <td>
                            <div className="admin-movie-cell">
                              <img
                                src={
                                  item.imageUrl || concessionFallbackPhoto(item)
                                }
                                alt=""
                                className="admin-movie-thumb admin-concession-thumb"
                                loading="lazy"
                                onError={(event) => {
                                  const fallback = concessionFallbackPhoto(item);
                                  if (
                                    event.currentTarget.getAttribute("src") !==
                                    fallback
                                  ) {
                                    event.currentTarget.src = fallback;
                                  }
                                }}
                              />
                              <div className="admin-movie-cell__text">
                                <strong>{item.name}</strong>
                                <span>
                                  {item.sku}
                                  {item.description
                                    ? ` · ${truncate(item.description, 70)}`
                                    : ""}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td>{concessionCategoryLabel(item.category)}</td>
                          <td>
                            <strong>
                              {formatMoney(item.amountMinor, item.currency)}
                            </strong>
                          </td>
                          <td>
                            {item.stockLimit == null
                              ? "Unlimited"
                              : soldOut
                                ? "0 (sold out)"
                                : item.stockLimit.toLocaleString()}
                          </td>
                          <td>
                            <span
                              className={`admin-status-pill ${
                                item.isAvailable
                                  ? "admin-status-pill--now_showing"
                                  : "admin-status-pill--draft"
                              }`}
                            >
                              {item.isAvailable ? "Available" : "Unavailable"}
                            </span>
                            {soldOut && item.isAvailable ? (
                              <span className="admin-movie-featured-tag">
                                Sold out (stock 0)
                              </span>
                            ) : null}
                          </td>
                          {canManageBranch ? (
                            <td>
                              <div className="concession-row-actions">
                                <button
                                  type="button"
                                  className="hc-button"
                                  onClick={() =>
                                    setEditing({ ...item } as EditorRow)
                                  }
                                  disabled={Boolean(rowBusyId)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="hc-button"
                                  onClick={() =>
                                    void toggleItemAvailability(item)
                                  }
                                  disabled={Boolean(rowBusyId)}
                                >
                                  {rowBusy
                                    ? "Saving…"
                                    : item.isAvailable
                                      ? "Hide"
                                      : "Make available"}
                                </button>
                                <button
                                  type="button"
                                  className="hc-button concession-delete-btn"
                                  onClick={() => setDeleting(item)}
                                  disabled={Boolean(rowBusyId)}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </AdminState>
        </>
      )}

      {editing ? (
        <AdminConcessionEditor
          key={
            editing === "new"
              ? `new-${branchId}`
              : `${editing.id}-${branchId}`
          }
          item={editing}
          defaultBranchId={branchId}
          orderingEnabledOverride={orderingEnabled}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            itemsQuery.reload();
          }}
        />
      ) : null}

      {deleting ? (
        <DeleteConcessionDialog
          item={deleting}
          branchName={
            locations.find((loc) => loc.id === deleting.locationId)?.name ||
            selectedBranch?.name ||
            "this branch"
          }
          busy={deleteBusy}
          onCancel={() => {
            if (!deleteBusy) setDeleting(null);
          }}
          onConfirm={() => void confirmDelete()}
        />
      ) : null}

      {syncOpen ? (
        <SyncConcessionsDialog
          initialSourceId={branchId}
          canManageAt={canManageAt}
          onClose={() => setSyncOpen(false)}
          onSynced={() => itemsQuery.reload()}
        />
      ) : null}
    </section>
  );
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max).trimEnd()}…` : value;
}
