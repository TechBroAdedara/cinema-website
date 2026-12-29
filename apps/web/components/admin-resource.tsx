"use client";

import { useState } from "react";
import { useAdmin } from "./admin-context";
import { AdminDialog, AdminState, useAdminQuery } from "./admin-ui";
import { AdminMovieEditor } from "./admin-movie-editor";
import { apiRequest, ApiError } from "@/lib/api";
import type { MovieSummary } from "@/lib/types";

export type Field = {
  key: string;
  label: string;
  type?:
    | "text"
    | "number"
    | "textarea"
    | "json"
    | "boolean"
    | "datetime"
    | "select"
    | "image"
    | "multi"
    | "price";
  required?: boolean;
  options?: { value: string; label: string }[];
  source?: string;
  initial?: unknown;
};
export type Resource = {
  title: string;
  path: string;
  permission: string;
  nameKey: string;
  fields: Field[];
  createPath?: string;
  locationScoped?: boolean;
  scopeMutations?: boolean;
  deletable?: boolean;
  managePermission?: string;
  statusPath?: string;
};
type Row = Record<string, unknown> & { id: string };

function labelOf(row: Row) {
  if (row.movie && row.screen && row.startsAt) {
    const movie = row.movie as { title: string };
    const screen = row.screen as { name: string };
    return `${movie.title} · ${screen.name} · ${new Date(String(row.startsAt)).toLocaleString()}`;
  }
  return String(row.name ?? row.title ?? row.reference ?? row.id);
}

const MOVIE_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  COMING_SOON: "Coming soon",
  NOW_SHOWING: "Now showing",
  ARCHIVED: "Archived",
};

export function AdminResource({ resource }: { resource: Resource }) {
  const { locationId, can, notify } = useAdmin();
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const scope =
    resource.locationScoped && locationId
      ? `?locationId=${encodeURIComponent(locationId)}`
      : "";
  const list = useAdminQuery<Row[]>(
    resource.scopeMutations && !locationId ? null : resource.path + scope,
  );
  const movies = useAdminQuery<Row[]>(
    resource.fields.some((f) => f.source === "/movies") ? "/movies" : null,
  );
  const genres = useAdminQuery<Row[]>(
    resource.fields.some((f) => f.source === "/genres")
      ? "/public/genres"
      : null,
  );
  const showtimes = useAdminQuery<Row[]>(
    resource.fields.some((f) => f.source === "/showtimes")
      ? `/showtimes${locationId ? `?locationId=${locationId}` : ""}`
      : null,
  );
  const screens = useAdminQuery<Row[]>(
    resource.fields.some((f) => f.source === "/screens")
      ? `/screens${locationId ? `?locationId=${locationId}` : ""}`
      : null,
  );
  const { locations } = useAdmin();

  function open(row: Row | "new") {
    const next: Record<string, unknown> = {};
    for (const field of resource.fields) {
      let value = row === "new" ? field.initial : row[field.key];
      if (
        row !== "new" &&
        field.key === "genreIds" &&
        Array.isArray(row.genres)
      ) {
        value = row.genres.map((g: { genre: { id: string } }) => g.genre.id);
      }
      if (
        row !== "new" &&
        ["locationIds", "movieIds", "showtimeIds"].includes(field.key)
      ) {
        const relation =
          field.key === "locationIds"
            ? "locations"
            : field.key === "movieIds"
              ? "movies"
              : "showtimes";
        const rows = row[relation];
        if (Array.isArray(rows))
          value = rows
            .map((r: Record<string, string>) => r[field.key.slice(0, -1)])
            .filter(Boolean);
      }
      if (row !== "new" && field.key === "prices" && Array.isArray(value)) {
        value =
          value.find(
            (p: { seatCategory: string }) => p.seatCategory === "STANDARD",
          )?.amountMinor ?? "";
      }
      if (field.type === "datetime" && typeof value === "string" && value) {
        const d = new Date(value);
        value = new Date(d.getTime() - d.getTimezoneOffset() * 60_000)
          .toISOString()
          .slice(0, 16);
      }
      if (field.key === "releaseDate" && typeof value === "string")
        value = value.slice(0, 10);
      if (
        field.type === "json" &&
        value !== undefined &&
        typeof value !== "string"
      )
        value = JSON.stringify(value, null, 2);
      next[field.key] = value ?? (field.type === "boolean" ? false : "");
    }
    if (row === "new" && resource.locationScoped) next.locationId = locationId;
    setValues(next);
    setError("");
    setFieldErrors({});
    setEditing(row);
  }

  async function save() {
    if (!editing) return;
    setBusy(true);
    setError("");
    setFieldErrors({});
    try {
      const body: Record<string, unknown> = {};
      for (const field of resource.fields) {
        if (
          editing !== "new" &&
          field.key === "locationId" &&
          (resource.createPath || resource.scopeMutations)
        )
          continue;
        const value = values[field.key];
        if (value === "" || value == null) {
          if (field.required) {
            setFieldErrors({ [field.key]: `${field.label} is required.` });
            setError("Please correct the highlighted fields.");
            return;
          }
          if (resource.scopeMutations && editing !== "new" &&
            (field.key === "description" || field.key === "imageUrl" || field.key === "stockLimit")) {
            body[field.key] = null;
          }
          continue;
        }
        if (
          field.type === "price" &&
          editing !== "new" &&
          Array.isArray(editing.prices)
        ) {
          const previous = editing.prices as {
            seatCategory: string;
            amountMinor: number;
            currency: string;
          }[];
          if (
            previous.find((p) => p.seatCategory === "STANDARD")?.amountMinor ===
            Number(value)
          )
            continue;
          body[field.key] = [
            { seatCategory: "STANDARD", amountMinor: Number(value) },
            ...previous
              .filter((p) => p.seatCategory !== "STANDARD")
              .map((p) => ({
                seatCategory: p.seatCategory,
                amountMinor: p.amountMinor,
                currency: p.currency,
              })),
          ];
          continue;
        }
        body[field.key] =
          field.type === "number"
            ? Number(value)
            : field.type === "price"
              ? [{ seatCategory: "STANDARD", amountMinor: Number(value) }]
              : field.type === "json"
                ? JSON.parse(String(value))
                : field.type === "multi"
                  ? Array.isArray(value)
                    ? value
                    : []
                  : field.type === "datetime"
                    ? new Date(String(value)).toISOString()
                    : value;
      }
      const path =
        editing === "new"
          ? (resource.createPath?.replace(
              ":locationId",
              String(values.locationId),
            ) ?? resource.path)
          : `${resource.path}/${encodeURIComponent(editing.id)}${resource.scopeMutations ? `?locationId=${encodeURIComponent(String(editing.locationId))}` : ""}`;
      if (editing === "new" && resource.createPath) delete body.locationId;
      const saved = await apiRequest<Row>(path, {
        method: editing === "new" ? "POST" : "PATCH",
        body: JSON.stringify(body),
      });
      if (resource.statusPath && body.status && saved.status !== body.status) {
        await apiRequest(`${resource.path}/${saved.id}/status`, {
          method: resource.statusPath === "POST" ? "POST" : "PATCH",
          body: JSON.stringify({ status: body.status }),
        });
      }
      notify("Changes saved.");
      setEditing(null);
      list.reload();
    } catch (cause) {
      if (cause instanceof ApiError && cause.details.length) {
        const mapped: Record<string, string> = {};
        const other: string[] = [];
        for (const detail of cause.details) {
          const key = detail.path.split(".")[0];
          if (resource.fields.some((field) => field.key === key)) {
            mapped[key] = mapped[key] ? `${mapped[key]} ${detail.message}` : detail.message;
          } else other.push(detail.message);
        }
        setFieldErrors(mapped);
        setError([Object.keys(mapped).length ? "Please correct the highlighted fields." : "", ...other].filter(Boolean).join(" ") || cause.message);
      } else setError(cause instanceof Error ? cause.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: Row) {
    if (!window.confirm(`Delete ${labelOf(row)}?`)) return;
    try {
      await apiRequest(`${resource.path}/${row.id}`, { method: "DELETE" });
      notify("Record deleted.");
      list.reload();
    } catch (cause) {
      notify(
        cause instanceof Error ? cause.message : "Unable to delete.",
        "error",
      );
    }
  }

  async function changeShowtimeStatus(row: Row, status: string) {
    try {
      await apiRequest(`${resource.path}/${row.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      notify("Showtime status updated.");
      list.reload();
    } catch (cause) {
      notify(
        cause instanceof Error ? cause.message : "Unable to update status.",
        "error",
      );
    }
  }

  async function uploadImage(field: Field, file: File) {
    setUploading(true);
    setError("");
    try {
      const signed = await apiRequest<{
        cloudName: string;
        apiKey: string;
        timestamp: number;
        folder: string;
        signature: string;
      }>("/media/sign", {
        method: "POST",
        body: JSON.stringify({
          folder: resource.path === "/movies" ? "movies" : "banners",
          resourceType: "image",
        }),
      });
      const form = new FormData();
      form.set("file", file);
      form.set("api_key", signed.apiKey);
      form.set("timestamp", String(signed.timestamp));
      form.set("folder", signed.folder);
      form.set("signature", signed.signature);
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(signed.cloudName)}/image/upload`,
        {
          method: "POST",
          body: form,
        },
      );
      const result = (await response.json()) as { secure_url?: string };
      if (!response.ok || !result.secure_url)
        throw new Error("Image upload failed.");
      setValues((old) => ({ ...old, [field.key]: result.secure_url }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  }

  function options(field: Field) {
    if (field.source === "locations")
      return locations.map((l) => ({ value: l.id, label: l.name }));
    if (
      field.source === "/movies" ||
      field.source === "/screens" ||
      field.source === "/genres" ||
      field.source === "/showtimes"
    ) {
      const rows =
        field.source === "/movies"
          ? movies.data
          : field.source === "/genres"
            ? genres.data
            : field.source === "/showtimes"
              ? showtimes.data
              : screens.data;
      return (rows ?? [])
        .filter(
          (r) =>
            field.source !== "/screens" ||
            !values.locationId ||
            r.locationId === values.locationId,
        )
        .map((r) => ({ value: r.id, label: labelOf(r) }));
    }
    return field.options ?? [];
  }

  return (
    <section
      className="
				admin-page
			"
    >
      <div
        className="
					admin-page__heading
				"
      >
        <h1>{resource.title}</h1>
        {can(resource.managePermission ?? `${resource.permission}.create`) && (
          <button
            onClick={() => open("new")}
            className="
							hc-button hc-button--primary
						"
          >
            {resource.path === "/movies" ? "Add movie" : "Create record"}
          </button>
        )}
      </div>
      <label
        className="
					hc-field
				"
      >
        <span>Search</span>
        <input value={search} onChange={(e) => setSearch(e.target.value)} />
      </label>
      <AdminState
        loading={list.loading}
        error={list.error}
        empty={!list.data?.length}
      >
        <div
          className="
						admin-table-wrap
					"
        >
          <table
            className="
							admin-table
						"
          >
            <thead>
              <tr>
                <th>Name</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.data
                ?.filter((r) =>
                  labelOf(r).toLowerCase().includes(search.toLowerCase()),
                )
                .map((r) => (
                  <tr key={r.id}>
                    {resource.path === "/movies" ? (
                      <>
                        <td>
                          <div className="admin-movie-cell">
                            {typeof r.posterUrl === "string" && r.posterUrl ? (
                              <img
                                src={r.posterUrl}
                                alt=""
                                className="admin-movie-thumb"
                                loading="lazy"
                              />
                            ) : (
                              <span
                                className="admin-movie-thumb admin-movie-thumb--empty"
                                aria-hidden="true"
                              >
                                {String(r.title ?? "M").slice(0, 1)}
                              </span>
                            )}
                            <div className="admin-movie-cell__text">
                              <strong>{labelOf(r)}</strong>
                              <span>
                                {[
                                  r.durationMinutes
                                    ? `${r.durationMinutes} min`
                                    : "",
                                  r.releaseDate
                                    ? String(r.releaseDate).slice(0, 10)
                                    : "",
                                ]
                                  .filter(Boolean)
                                  .join(" · ") || "No release date set"}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span
                            className={`admin-status-pill admin-status-pill--${String(r.status ?? "").toLowerCase()}`}
                          >
                            {MOVIE_STATUS_LABELS[String(r.status)] ??
                              String(r.status ?? "—")}
                          </span>
                          {r.isFeatured ? (
                            <span className="admin-movie-featured-tag">
                              Featured
                            </span>
                          ) : null}
                        </td>
                      </>
                    ) : (
                      <>
                        <td>{labelOf(r)}</td>
                        <td>
                          {String(
                            r.status ??
                              (r.isActive === undefined
                                ? "—"
                                : r.isActive
                                  ? "Active"
                                  : "Inactive"),
                          )}
                        </td>
                      </>
                    )}
                    <td>
                      {can(
                        resource.managePermission ??
                          `${resource.permission}.update`,
                      ) && (
                        <button
                          onClick={() => open(r)}
                          className="
														hc-button
													"
                        >
                          Edit
                        </button>
                      )}
                      {resource.path === "/showtimes" &&
                        can("showtimes.update") &&
                        r.status !== "CANCELLED" && (
                          <select
                            aria-label={`Status for ${labelOf(r)}`}
                            value={String(r.status)}
                            onChange={(e) =>
                              void changeShowtimeStatus(r, e.target.value)
                            }
                          >
                            {["SCHEDULED", "ONGOING", "COMPLETED"].map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        )}
                      {resource.deletable &&
                        can(
                          resource.managePermission ??
                            `${resource.permission}.delete`,
                        ) && (
                          <button
                            onClick={() => void remove(r)}
                            className="
															hc-button
														"
                          >
                            Delete
                          </button>
                        )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </AdminState>
      {resource.path === "/movies" ? (
        <AdminMovieEditor
          open={Boolean(editing)}
          movie={editing}
          genres={(genres.data ?? []).map((g) => ({
            id: g.id,
            name: String(g.name ?? ""),
            slug: typeof g.slug === "string" ? g.slug : undefined,
          }))}
          genresLoading={genres.loading}
          genresError={genres.error}
          onRetryGenres={genres.reload}
          siblingMovies={(list.data ?? []) as unknown as MovieSummary[]}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            list.reload();
          }}
        />
      ) : (
        <AdminDialog
          title={
            editing === "new"
              ? `Create ${resource.title}`
              : `Edit ${resource.title}`
          }
          open={Boolean(editing)}
          onClose={() => setEditing(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
            className="
  						guest-form
  					"
          >
            {error && <p role="alert" className="inline-error">{error}</p>}
            {resource.fields
              .filter(
                (f) =>
                  !(
                    editing !== "new" &&
                    f.key === "locationId" &&
                    (resource.createPath || resource.scopeMutations)
                  ),
              )
              .map((field) => {
                const value = values[field.key];
                const fieldError = fieldErrors[field.key];
                const errorId = `admin-field-${field.key}-error`;
                const accessibility = { "aria-invalid": Boolean(fieldError), "aria-describedby": fieldError ? errorId : undefined };
                const change = (v: unknown) => {
                  setValues((old) => ({ ...old, [field.key]: v }));
                  setFieldErrors((old) => {
                    if (!old[field.key]) return old;
                    const next = { ...old };
                    delete next[field.key];
                    return next;
                  });
                };
                return (
                  <label
                    key={field.key}
                    className="
  										hc-field
  									"
                  >
                    <span>{field.label}</span>
                    {field.type === "multi" ? (
                      <select
                        {...accessibility}
                        multiple
                        value={Array.isArray(value) ? value.map(String) : []}
                        onChange={(e) =>
                          change(
                            Array.from(e.target.selectedOptions, (o) => o.value),
                          )
                        }
                      >
                        {options(field).map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    ) : field.type === "image" ? (
                      <>
                        <input
                          {...accessibility}
                          required={field.required}
                          type="url"
                          value={String(value ?? "")}
                          onChange={(e) => change(e.target.value)}
                        />
                        {can("media.sign") && (
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploading}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) void uploadImage(field, file);
                            }}
                          />
                        )}
                      </>
                    ) : field.type === "select" ? (
                      <select
                        {...accessibility}
                        required={field.required}
                        value={String(value ?? "")}
                        onChange={(e) => change(e.target.value)}
                      >
                        <option value="">Select</option>
                        {options(field).map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    ) : field.type === "boolean" ? (
                      <input
                        {...accessibility}
                        type="checkbox"
                        checked={Boolean(value)}
                        onChange={(e) => change(e.target.checked)}
                      />
                    ) : field.type === "textarea" || field.type === "json" ? (
                      <textarea
                        {...accessibility}
                        required={field.required}
                        value={String(value ?? "")}
                        onChange={(e) => change(e.target.value)}
                      />
                    ) : (
                      <input
                        {...accessibility}
                        required={field.required}
                        type={
                          field.type === "number" || field.type === "price"
                            ? "number"
                            : field.type === "datetime"
                              ? "datetime-local"
                              : "text"
                        }
                        value={String(value ?? "")}
                        onChange={(e) => change(e.target.value)}
                      />
                    )}
                    {fieldError && <span id={errorId} className="admin-field-error">{fieldError}</span>}
                  </label>
                );
              })}
            <button
              disabled={busy || uploading}
              className="
  							hc-button hc-button--primary
  						"
            >
              Save
            </button>
          </form>
        </AdminDialog>
      )}
    </section>
  );
}
