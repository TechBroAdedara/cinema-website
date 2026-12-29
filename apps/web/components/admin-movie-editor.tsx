"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { apiRequest, ApiError } from "@/lib/api";
import type { MovieSummary } from "@/lib/types";
import { useAdmin } from "./admin-context";
import { AdminMoviePreview } from "./admin-movie-preview";

type Row = Record<string, unknown> & { id: string };
type MovieStatus = MovieSummary["status"];

export interface MovieGenreOption {
  id: string;
  name: string;
  slug?: string;
}

type MovieFormValues = {
  title: string;
  slug: string;
  synopsis: string;
  status: MovieStatus;
  isFeatured: boolean;
  genreIds: string[];
  durationMinutes: string;
  releaseDate: string;
  ageClassification: string;
  language: string;
  director: string;
  cast: string[];
  posterUrl: string;
  backdropUrl: string;
  trailerUrl: string;
};

type FieldKey = keyof MovieFormValues;

const MOVIE_STATUSES: { value: MovieStatus; label: string }[] = [
  { value: "DRAFT", label: "Draft (hidden from guests)" },
  { value: "COMING_SOON", label: "Coming soon" },
  { value: "NOW_SHOWING", label: "Now showing" },
  { value: "ARCHIVED", label: "Archived (hidden from guests)" },
];

const STATUS_HINTS: Record<MovieStatus, string> = {
  DRAFT:
    "Only admins can see this film. Switch to Coming soon or Now showing to publish it.",
  COMING_SOON:
    "Published publicly as an upcoming release. Guests can read about it ahead of screenings.",
  NOW_SHOWING:
    "Published publicly as a current release. Guests can book tickets once showtimes are scheduled.",
  ARCHIVED:
    "Removed from public listings and its public page URL is taken offline.",
};

const AGE_RATING_SUGGESTIONS = [
  "G",
  "PG",
  "PG-13",
  "12",
  "12A",
  "15",
  "18",
  "U",
  "R",
  "NC-17",
];

const LANGUAGE_SUGGESTIONS = [
  "English",
  "Yoruba",
  "Pidgin",
  "Hausa",
  "Igbo",
  "French",
  "Hindi",
];

function asText(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function isMovieStatus(value: unknown): value is MovieStatus {
  return (
    value === "DRAFT" ||
    value === "COMING_SOON" ||
    value === "NOW_SHOWING" ||
    value === "ARCHIVED"
  );
}

export function slugifyTitle(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 220);
}

function cleanSlugInput(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-{2,}/g, "-")
    .slice(0, 220);
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function previewImageUrl(value: string): string | null {
  return isValidHttpUrl(value) ? value.trim() : null;
}

function buildInitialValues(movie: Row | "new"): MovieFormValues {
  if (movie === "new") {
    return {
      title: "",
      slug: "",
      synopsis: "",
      status: "DRAFT",
      isFeatured: false,
      genreIds: [],
      durationMinutes: "",
      releaseDate: "",
      ageClassification: "",
      language: "English",
      director: "",
      cast: [],
      posterUrl: "",
      backdropUrl: "",
      trailerUrl: "",
    };
  }
  const genreRows = Array.isArray(movie.genres) ? movie.genres : [];
  return {
    title: asText(movie.title),
    slug: asText(movie.slug),
    synopsis: asText(movie.synopsis),
    status: isMovieStatus(movie.status) ? movie.status : "DRAFT",
    isFeatured: Boolean(movie.isFeatured),
    genreIds: genreRows
      .map((entry) =>
        asText((entry as { genre?: { id?: unknown } } | null)?.genre?.id),
      )
      .filter(Boolean),
    durationMinutes:
      movie.durationMinutes == null ? "" : String(movie.durationMinutes),
    releaseDate: asText(movie.releaseDate).slice(0, 10),
    ageClassification: asText(movie.ageClassification),
    language: asText(movie.language) || "English",
    director: asText(movie.director),
    cast: Array.isArray(movie.cast)
      ? movie.cast.map((item) => String(item).trim()).filter(Boolean)
      : [],
    posterUrl: asText(movie.posterUrl),
    backdropUrl: asText(movie.backdropUrl),
    trailerUrl: asText(movie.trailerUrl),
  };
}

function mergeCast(values: string[], draft: string): string[] {
  const combined = draft.trim() ? [...values, draft.trim()] : [...values];
  return Array.from(new Set(combined.map((item) => item.trim()).filter(Boolean)));
}

export function AdminMovieEditor({
  open,
  movie,
  genres,
  genresLoading,
  genresError,
  onRetryGenres,
  siblingMovies,
  onClose,
  onSaved,
}: {
  open: boolean;
  movie: Row | "new" | null;
  genres: MovieGenreOption[];
  genresLoading?: boolean;
  genresError?: string;
  onRetryGenres?: () => void;
  siblingMovies: MovieSummary[];
  onClose: () => void;
  onSaved: () => void;
}) {
  if (!open || !movie) return null;
  const key = movie === "new" ? "new" : movie.id;
  return (
    <MovieEditorSession
      key={key}
      movie={movie}
      genres={genres}
      genresLoading={genresLoading}
      genresError={genresError}
      onRetryGenres={onRetryGenres}
      siblingMovies={siblingMovies}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function MovieEditorSession({
  movie,
  genres,
  genresLoading,
  genresError,
  onRetryGenres,
  siblingMovies,
  onClose,
  onSaved,
}: {
  movie: Row | "new";
  genres: MovieGenreOption[];
  genresLoading?: boolean;
  genresError?: string;
  onRetryGenres?: () => void;
  siblingMovies: MovieSummary[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { can, notify } = useAdmin();
  const [values, setValues] = useState<MovieFormValues>(() =>
    buildInitialValues(movie),
  );
  const [initialSnapshot] = useState(() =>
    JSON.stringify(buildInitialValues(movie)),
  );
  const [slugTouched, setSlugTouched] = useState(movie !== "new");
  const [castDraft, setCastDraft] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FieldKey, string>>
  >({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploadingField, setUploadingField] = useState<
    "posterUrl" | "backdropUrl" | null
  >(null);
  const [mobilePane, setMobilePane] = useState<"form" | "preview">("form");
  const formRef = useRef<HTMLFormElement>(null);
  const formPaneRef = useRef<HTMLDivElement>(null);

  const isDirty =
    JSON.stringify(values) !== initialSnapshot || Boolean(castDraft.trim());

  const requestClose = () => {
    if (busy) return;
    if (
      isDirty &&
      !window.confirm("Discard the unsaved changes to this movie?")
    ) {
      return;
    }
    onClose();
  };

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!busy) {
          if (
            isDirty &&
            !window.confirm("Discard the unsaved changes to this movie?")
          ) {
            return;
          }
          onClose();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [busy, isDirty, onClose]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const genreById = useMemo(
    () => new Map(genres.map((genre) => [genre.id, genre])),
    [genres],
  );

  function setField<K extends FieldKey>(key: K, value: MovieFormValues[K]) {
    setValues((old) => ({ ...old, [key]: value }));
    setFieldErrors((old) => {
      if (!old[key]) return old;
      const next = { ...old };
      delete next[key];
      return next;
    });
  }

  function handleTitleChange(title: string) {
    setValues((old) => ({
      ...old,
      title,
      slug: slugTouched ? old.slug : slugifyTitle(title),
    }));
    setFieldErrors((old) => {
      if (!old.title && (slugTouched || !old.slug)) return old;
      const next = { ...old };
      delete next.title;
      if (!slugTouched) delete next.slug;
      return next;
    });
  }

  function toggleGenre(id: string) {
    const exists = values.genreIds.includes(id);
    setField(
      "genreIds",
      exists
        ? values.genreIds.filter((item) => item !== id)
        : [...values.genreIds, id],
    );
  }

  function commitCastPieces(raw: string) {
    const pieces = raw
      .split(/[,\n]/)
      .map((piece) => piece.trim())
      .filter(Boolean);
    if (!pieces.length) return false;
    const tooLong = pieces.find((piece) => piece.length > 160);
    if (tooLong) {
      setFieldErrors((old) => ({
        ...old,
        cast: `"${tooLong.slice(0, 24)}…" is over 160 characters.`,
      }));
      return false;
    }
    const next = mergeCast(values.cast, pieces.join("\n"));
    if (next.length > 30) {
      setFieldErrors((old) => ({
        ...old,
        cast: "You can add up to 30 cast members.",
      }));
      return false;
    }
    setField("cast", next);
    return true;
  }

  function handleCastKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      if (castDraft.trim()) {
        if (commitCastPieces(castDraft)) setCastDraft("");
      }
      return;
    }
    if (event.key === "Backspace" && !castDraft && values.cast.length) {
      event.preventDefault();
      setValues((old) => ({ ...old, cast: old.cast.slice(0, -1) }));
    }
  }

  function validateForm(effectiveCast: string[]) {
    const next: Partial<Record<FieldKey, string>> = {};
    const title = values.title.trim();
    if (!title) next.title = "Title is required.";
    else if (title.length > 200)
      next.title = "Title must be 200 characters or fewer.";

    if (!values.synopsis.trim()) next.synopsis = "Synopsis is required.";

    const durationRaw = values.durationMinutes.trim();
    if (!durationRaw) next.durationMinutes = "Duration is required.";
    else if (
      !Number.isInteger(Number(durationRaw)) ||
      Number(durationRaw) <= 0
    ) {
      next.durationMinutes = "Enter a whole number of minutes greater than 0.";
    }

    const slug = values.slug.trim();
    if (
      slug &&
      (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 220)
    ) {
      next.slug = "Use lowercase letters, numbers and single hyphens.";
    }

    (
      [
        ["posterUrl", values.posterUrl],
        ["backdropUrl", values.backdropUrl],
        ["trailerUrl", values.trailerUrl],
      ] as const
    ).forEach(([key, raw]) => {
      if (raw.trim() && !isValidHttpUrl(raw)) {
        next[key] = "Enter a full URL starting with https:// (or leave blank).";
      }
    });

    if (values.releaseDate) {
      const date = new Date(`${values.releaseDate}T00:00:00Z`);
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(values.releaseDate) ||
        Number.isNaN(date.getTime())
      ) {
        next.releaseDate = "Choose a valid date.";
      }
    }

    if (values.director.trim().length > 160)
      next.director = "Director must be 160 characters or fewer.";
    if (values.ageClassification.trim().length > 20)
      next.ageClassification = "Keep age classification under 20 characters.";

    const language = values.language.trim();
    if (language.length < 2 || language.length > 32)
      next.language = "Enter a language name or code (2–32 characters).";

    if (effectiveCast.length > 30)
      next.cast = "You can add up to 30 cast members.";

    return next;
  }

  async function save() {
    if (busy) return;
    const effectiveCast = mergeCast(values.cast, castDraft);
    const nextErrors = validateForm(effectiveCast);
    if (Object.keys(nextErrors).length) {
      setFieldErrors(nextErrors);
      setError("Please correct the highlighted fields before saving.");
      formPaneRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      window.setTimeout(() => {
        formRef.current
          ?.querySelector<HTMLElement>('[aria-invalid="true"]')
          ?.focus();
      }, 50);
      return;
    }

    const payload: Record<string, unknown> = {
      title: values.title.trim(),
      synopsis: values.synopsis.trim(),
      durationMinutes: Number(values.durationMinutes),
      status: values.status,
      isFeatured: values.isFeatured,
      genreIds: values.genreIds,
      cast: effectiveCast,
      language: values.language.trim(),
      director: values.director.trim() || null,
      ageClassification: values.ageClassification.trim() || null,
      releaseDate: values.releaseDate || null,
      posterUrl: values.posterUrl.trim() || null,
      backdropUrl: values.backdropUrl.trim() || null,
      trailerUrl: values.trailerUrl.trim() || null,
    };
    const slug = slugifyTitle(values.slug || values.title);
    if (slug) payload.slug = slug;

    setBusy(true);
    setError("");
    setFieldErrors({});
    try {
      const path =
        movie === "new"
          ? "/movies"
          : `/movies/${encodeURIComponent(movie.id)}`;
      await apiRequest(path, {
        method: movie === "new" ? "POST" : "PATCH",
        body: JSON.stringify(payload),
      });
      notify(
        movie === "new"
          ? values.status === "DRAFT"
            ? "Movie created as a draft (hidden from guests)."
            : "Movie created."
          : "Movie changes saved.",
      );
      onSaved();
    } catch (cause) {
      const mapped: Partial<Record<FieldKey, string>> = {};
      const other: string[] = [];
      let slugConflict = false;
      if (cause instanceof ApiError) {
        if (cause.code === "MOVIE_SLUG_IN_USE") slugConflict = true;
        for (const detail of cause.details) {
          const key = detail.path.split(".")[0] as FieldKey;
          if (Object.hasOwn(buildInitialValues(movie), key)) {
            mapped[key] = mapped[key]
              ? `${mapped[key]} ${detail.message}`
              : detail.message;
          } else {
            other.push(detail.message);
          }
        }
      }
      if (slugConflict) {
        mapped.slug = "That URL slug is already used by another movie. Try another slug.";
      }
      setFieldErrors(mapped);
      setError(
        [
          Object.keys(mapped).length
            ? "Please correct the highlighted fields."
            : "",
          ...other,
        ]
          .filter(Boolean)
          .join(" ") ||
          (cause instanceof Error ? cause.message : "Unable to save the movie."),
      );
      formPaneRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      window.setTimeout(() => {
        formRef.current
          ?.querySelector<HTMLElement>('[aria-invalid="true"]')
          ?.focus();
      }, 50);
    } finally {
      setBusy(false);
    }
  }

  async function uploadImage(
    fieldKey: "posterUrl" | "backdropUrl",
    file: File,
  ) {
    if (file.size > 15 * 1024 * 1024) {
      setFieldErrors((old) => ({
        ...old,
        [fieldKey]: "Please choose an image smaller than 15 MB.",
      }));
      return;
    }
    setUploadingField(fieldKey);
    setFieldErrors((old) => {
      const next = { ...old };
      delete next[fieldKey];
      return next;
    });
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
          folder: "movies",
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
        { method: "POST", body: form },
      );
      const result = (await response.json()) as {
        secure_url?: string;
        error?: { message?: string };
      };
      if (!response.ok || !result.secure_url) {
        throw new Error(
          result.error?.message || "Image upload failed. Please try again.",
        );
      }
      setField(fieldKey, result.secure_url);
    } catch (cause) {
      setFieldErrors((old) => ({
        ...old,
        [fieldKey]:
          cause instanceof Error ? cause.message : "Image upload failed.",
      }));
    } finally {
      setUploadingField(null);
    }
  }

  const previewCast = mergeCast(values.cast, castDraft);
  const previewMovie: MovieSummary = {
    id: movie === "new" ? "preview" : movie.id,
    title: values.title.trim() || "Untitled film",
    slug: slugifyTitle(values.slug || values.title) || "film",
    synopsis:
      values.synopsis.trim() ||
      "Add a synopsis and it will appear here under 'About the film'.",
    posterUrl: previewImageUrl(values.posterUrl),
    backdropUrl: previewImageUrl(values.backdropUrl),
    trailerUrl: previewImageUrl(values.trailerUrl),
    durationMinutes:
      Number(values.durationMinutes) > 0
        ? Math.floor(Number(values.durationMinutes))
        : 0,
    director: values.director.trim() || null,
    cast: previewCast,
    releaseDate: values.releaseDate || null,
    ageClassification: values.ageClassification.trim() || null,
    language: values.language.trim() || "English",
    status: values.status,
    isFeatured: values.isFeatured,
    genres: values.genreIds
      .map((id) => genreById.get(id))
      .filter((genre): genre is MovieGenreOption => Boolean(genre))
      .map((genre) => ({
        genre: {
          id: genre.id,
          name: genre.name,
          slug: genre.slug ?? "",
        },
      })),
  };

  const liveHref =
    movie !== "new" &&
    (movie.status === "NOW_SHOWING" || movie.status === "COMING_SOON") &&
    typeof movie.slug === "string" &&
    movie.slug
      ? `/movies/${encodeURIComponent(movie.slug)}`
      : null;

  const savedSlug = movie !== "new" ? asText(movie.slug) : "";
  const effectiveSlug = previewMovie.slug;

  function renderFieldError(key: FieldKey) {
    const message = fieldErrors[key];
    if (!message) return null;
    return (
      <span className="movie-field__error" id={`movie-${key}-error`}>
        {message}
      </span>
    );
  }

  function fieldAccessibility(key: FieldKey) {
    return {
      "aria-invalid": Boolean(fieldErrors[key]),
      "aria-describedby": fieldErrors[key]
        ? `movie-${key}-error`
        : undefined,
    };
  }

  return (
    <div
      className="admin-dialog-backdrop movie-editor-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div
        className="admin-dialog movie-editor-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="movie-editor-title"
      >
        <header className="admin-dialog__header movie-editor-header">
          <div>
            <h2
              id="movie-editor-title"
              title={
                movie !== "new" && values.title.trim()
                  ? `Edit movie: ${values.title.trim()}`
                  : undefined
              }
            >
              {movie === "new"
                ? "Add movie"
                : `Edit movie${values.title.trim() ? `: ${values.title.trim()}` : ""}`}
            </h2>
            <p>
              {movie === "new"
                ? "Fill in the details and watch the public preview update as you type."
                : "Edit the details below. Guests only see changes after you save."}
            </p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            disabled={busy}
            aria-label="Close movie editor"
          >
            ×
          </button>
        </header>

        <div className="movie-editor-mobile-tabs" role="group" aria-label="Editor view">
          <button
            type="button"
            aria-pressed={mobilePane === "form"}
            onClick={() => setMobilePane("form")}
          >
            Edit details
          </button>
          <button
            type="button"
            aria-pressed={mobilePane === "preview"}
            onClick={() => setMobilePane("preview")}
          >
            Preview
          </button>
        </div>

        <div className="movie-editor-body">
          <div
            ref={formPaneRef}
            className={`movie-editor-form-pane${
              mobilePane === "preview"
                ? " movie-editor-pane--inactive"
                : ""
            }`}
          >
            <form
              id="movie-editor-form"
              ref={formRef}
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
              className="movie-editor-form"
            >
              {error ? (
                <p role="alert" className="movie-form-alert">
                  {error}
                </p>
              ) : null}

              <section className="movie-form-section">
                <div className="movie-form-section__heading">
                  <h3>Basics</h3>
                  <p>The title, summary and genres guests browse by.</p>
                </div>

                <div className="movie-field">
                  <label htmlFor="movie-field-title">
                    Title <span className="movie-field__required">*</span>
                  </label>
                  <input
                    id="movie-field-title"
                    type="text"
                    autoFocus
                    maxLength={200}
                    placeholder="e.g. The Last Horizon"
                    value={values.title}
                    onChange={(event) => handleTitleChange(event.target.value)}
                    {...fieldAccessibility("title")}
                  />
                  {renderFieldError("title")}
                </div>

                <div className="movie-field">
                  <label htmlFor="movie-field-synopsis">
                    Synopsis <span className="movie-field__required">*</span>
                  </label>
                  <textarea
                    id="movie-field-synopsis"
                    rows={4}
                    placeholder="Write a short, engaging summary of the story…"
                    value={values.synopsis}
                    onChange={(event) =>
                      setField("synopsis", event.target.value)
                    }
                    {...fieldAccessibility("synopsis")}
                  />
                  <span className="movie-field__hint">
                    Shown under “About the film” on the public movie page.
                  </span>
                  {renderFieldError("synopsis")}
                </div>

                <div className="movie-field">
                  <div className="movie-field__label-row">
                    <span id="movie-genres-label">Genres</span>
                    {values.genreIds.length ? (
                      <button
                        type="button"
                        className="movie-field__link-btn"
                        onClick={() => setField("genreIds", [])}
                      >
                        Clear ({values.genreIds.length})
                      </button>
                    ) : null}
                  </div>
                  {genresLoading ? (
                    <p className="movie-field__hint">Loading genres…</p>
                  ) : genresError ? (
                    <div className="movie-field__hint">
                      <span>Could not load genres: {genresError}</span>
                      {onRetryGenres ? (
                        <button
                          type="button"
                          className="movie-field__link-btn"
                          onClick={onRetryGenres}
                        >
                          Retry
                        </button>
                      ) : null}
                    </div>
                  ) : genres.length ? (
                    <div
                      className="genre-chip-group"
                      role="group"
                      aria-labelledby="movie-genres-label"
                    >
                      {genres.map((genre) => {
                        const selected = values.genreIds.includes(genre.id);
                        return (
                          <button
                            key={genre.id}
                            type="button"
                            className="genre-chip"
                            aria-pressed={selected}
                            onClick={() => toggleGenre(genre.id)}
                          >
                            {selected ? "✓ " : ""}
                            {genre.name}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="movie-field__hint">
                      No genres exist yet. Create them on the Genres page first.
                    </p>
                  )}
                  <span className="movie-field__hint">
                    Guests can filter listings by genre on the Movies page.
                  </span>
                </div>
              </section>

              <section className="movie-form-section">
                <div className="movie-form-section__heading">
                  <h3>Images &amp; trailer</h3>
                  <p>Artwork for cards, the movie page hero and home hero.</p>
                </div>

                <div className="movie-form-grid">
                  <MovieImageField
                    id="poster"
                    label="Poster image"
                    hint="Portrait 2:3 works best (e.g. 600 × 900 px)."
                    aspect="poster"
                    value={values.posterUrl}
                    onChange={(value) => setField("posterUrl", value)}
                    error={fieldErrors.posterUrl}
                    uploading={uploadingField === "posterUrl"}
                    canUpload={can("media.sign")}
                    disabled={uploadingField !== null && uploadingField !== "posterUrl"}
                    onUpload={(file) => void uploadImage("posterUrl", file)}
                  />
                  <MovieImageField
                    id="backdrop"
                    label="Backdrop image"
                    hint="Wide 16:9 landscape works best (e.g. 1600 × 900 px)."
                    aspect="backdrop"
                    value={values.backdropUrl}
                    onChange={(value) => setField("backdropUrl", value)}
                    error={fieldErrors.backdropUrl}
                    uploading={uploadingField === "backdropUrl"}
                    canUpload={can("media.sign")}
                    disabled={uploadingField !== null && uploadingField !== "backdropUrl"}
                    onUpload={(file) => void uploadImage("backdropUrl", file)}
                  />
                </div>

                <div className="movie-field">
                  <label htmlFor="movie-field-trailerUrl">Trailer URL</label>
                  <input
                    id="movie-field-trailerUrl"
                    type="url"
                    inputMode="url"
                    placeholder="https://www.youtube.com/watch?v=…"
                    value={values.trailerUrl}
                    onChange={(event) =>
                      setField("trailerUrl", event.target.value)
                    }
                    {...fieldAccessibility("trailerUrl")}
                  />
                  <span className="movie-field__hint">
                    Optional. Appears as a “Watch trailer” link on the movie page.
                  </span>
                  {renderFieldError("trailerUrl")}
                </div>
              </section>

              <section className="movie-form-section">
                <div className="movie-form-section__heading">
                  <h3>Release &amp; credits</h3>
                  <p>Runtime, release date, age rating and people in the film.</p>
                </div>

                <div className="movie-form-grid">
                  <div className="movie-field">
                    <label htmlFor="movie-field-durationMinutes">
                      Duration (minutes){" "}
                      <span className="movie-field__required">*</span>
                    </label>
                    <input
                      id="movie-field-durationMinutes"
                      type="number"
                      min={1}
                      step={1}
                      inputMode="numeric"
                      placeholder="120"
                      value={values.durationMinutes}
                      onChange={(event) =>
                        setField("durationMinutes", event.target.value)
                      }
                      {...fieldAccessibility("durationMinutes")}
                    />
                    {renderFieldError("durationMinutes")}
                  </div>

                  <div className="movie-field">
                    <label htmlFor="movie-field-releaseDate">Release date</label>
                    <input
                      id="movie-field-releaseDate"
                      type="date"
                      value={values.releaseDate}
                      onChange={(event) =>
                        setField("releaseDate", event.target.value)
                      }
                      {...fieldAccessibility("releaseDate")}
                    />
                    <span className="movie-field__hint">
                      Shown in the film metadata pills.
                    </span>
                    {renderFieldError("releaseDate")}
                  </div>

                  <div className="movie-field">
                    <label htmlFor="movie-field-ageClassification">
                      Age classification
                    </label>
                    <input
                      id="movie-field-ageClassification"
                      type="text"
                      list="movie-age-rating-options"
                      maxLength={20}
                      placeholder="e.g. PG-13, 12A"
                      value={values.ageClassification}
                      onChange={(event) =>
                        setField("ageClassification", event.target.value)
                      }
                      {...fieldAccessibility("ageClassification")}
                    />
                    <datalist id="movie-age-rating-options">
                      {AGE_RATING_SUGGESTIONS.map((rating) => (
                        <option key={rating} value={rating} />
                      ))}
                    </datalist>
                    {renderFieldError("ageClassification")}
                  </div>

                  <div className="movie-field">
                    <label htmlFor="movie-field-language">
                      Language <span className="movie-field__required">*</span>
                    </label>
                    <input
                      id="movie-field-language"
                      type="text"
                      list="movie-language-options"
                      maxLength={32}
                      placeholder="English"
                      value={values.language}
                      onChange={(event) =>
                        setField("language", event.target.value)
                      }
                      {...fieldAccessibility("language")}
                    />
                    <datalist id="movie-language-options">
                      {LANGUAGE_SUGGESTIONS.map((language) => (
                        <option key={language} value={language} />
                      ))}
                    </datalist>
                    {renderFieldError("language")}
                  </div>

                  <div className="movie-field movie-field--full">
                    <label htmlFor="movie-field-director">Director</label>
                    <input
                      id="movie-field-director"
                      type="text"
                      maxLength={160}
                      placeholder="Director’s full name"
                      value={values.director}
                      onChange={(event) =>
                        setField("director", event.target.value)
                      }
                      {...fieldAccessibility("director")}
                    />
                    {renderFieldError("director")}
                  </div>

                  <div className="movie-field movie-field--full">
                    <div className="movie-field__label-row">
                      <label htmlFor="movie-field-cast-input">Cast</label>
                      <span className="movie-field__counter">
                        {values.cast.length}/30
                      </span>
                    </div>
                    <div
                      className={`cast-input-box${
                        fieldErrors.cast ? " cast-input-box--invalid" : ""
                      }`}
                    >
                      {values.cast.map((person) => (
                        <span key={person} className="cast-chip">
                          {person}
                          <button
                            type="button"
                            aria-label={`Remove ${person}`}
                            onClick={() =>
                              setValues((old) => ({
                                ...old,
                                cast: old.cast.filter(
                                  (item) => item !== person,
                                ),
                              }))
                            }
                          >
                            ×
                          </button>
                        </span>
                      ))}
                      <input
                        id="movie-field-cast-input"
                        type="text"
                        placeholder={
                          values.cast.length
                            ? "Add another actor…"
                            : "Type a name, then press Enter or comma"
                        }
                        value={castDraft}
                        onChange={(event) => {
                          if (
                            event.target.value.includes(",") ||
                            event.target.value.includes("\n")
                          ) {
                            if (commitCastPieces(event.target.value)) {
                              setCastDraft("");
                            }
                          } else {
                            setCastDraft(event.target.value);
                            setFieldErrors((old) => {
                              if (!old.cast) return old;
                              const next = { ...old };
                              delete next.cast;
                              return next;
                            });
                          }
                        }}
                        onKeyDown={handleCastKeyDown}
                        onBlur={() => {
                          if (
                            castDraft.trim() &&
                            commitCastPieces(castDraft)
                          ) {
                            setCastDraft("");
                          }
                        }}
                        onPaste={(event) => {
                          const text = event.clipboardData.getData("text");
                          if (text.includes(",") || text.includes("\n")) {
                            event.preventDefault();
                            if (commitCastPieces(text)) setCastDraft("");
                          }
                        }}
                      />
                    </div>
                    <span className="movie-field__hint">
                      Press Enter or comma after each name. You can also paste a
                      comma-separated list.
                    </span>
                    {renderFieldError("cast")}
                  </div>
                </div>
              </section>

              <section className="movie-form-section">
                <div className="movie-form-section__heading">
                  <h3>Visibility &amp; link</h3>
                  <p>Control whether guests can see the film and its page URL.</p>
                </div>

                <div className="movie-field">
                  <label htmlFor="movie-field-status">
                    Status <span className="movie-field__required">*</span>
                  </label>
                  <select
                    id="movie-field-status"
                    value={values.status}
                    onChange={(event) =>
                      setField("status", event.target.value as MovieStatus)
                    }
                  >
                    {MOVIE_STATUSES.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <span className="movie-field__hint">
                    {STATUS_HINTS[values.status]}
                  </span>
                </div>

                <label className="movie-switch-row" htmlFor="movie-field-isFeatured">
                  <input
                    id="movie-field-isFeatured"
                    type="checkbox"
                    className="movie-switch"
                    checked={values.isFeatured}
                    onChange={(event) =>
                      setField("isFeatured", event.target.checked)
                    }
                  />
                  <span className="movie-switch-row__text">
                    <strong>Featured film</strong>
                    <span>
                      Featured published films appear in the homepage hero
                      slideshow and are ordered first in public listings.
                    </span>
                  </span>
                </label>

                <div className="movie-field">
                  <div className="movie-field__label-row">
                    <label htmlFor="movie-field-slug">URL slug</label>
                    <button
                      type="button"
                      className="movie-field__link-btn"
                      onClick={() => {
                        setSlugTouched(false);
                        setField("slug", slugifyTitle(values.title));
                      }}
                    >
                      Generate from title
                    </button>
                  </div>
                  <div className="slug-input-group">
                    <span className="slug-input-group__prefix">/movies/</span>
                    <input
                      id="movie-field-slug"
                      type="text"
                      maxLength={220}
                      placeholder="auto-generated-from-title"
                      value={values.slug}
                      onChange={(event) => {
                        setSlugTouched(true);
                        setField("slug", cleanSlugInput(event.target.value));
                      }}
                      onBlur={() => {
                        if (values.slug) setField("slug", slugifyTitle(values.slug));
                      }}
                      {...fieldAccessibility("slug")}
                    />
                  </div>
                  <span className="movie-field__hint">
                    Public address: <code>/movies/{effectiveSlug}</code>
                  </span>
                  {movie !== "new" && savedSlug && values.slug !== savedSlug ? (
                    <span className="movie-field__warning">
                      Changing the slug changes the public URL — links to the old
                      address will no longer work.
                    </span>
                  ) : null}
                  {renderFieldError("slug")}
                </div>
              </section>
            </form>
          </div>

          <div
            className={`movie-editor-preview-pane${
              mobilePane === "form" ? " movie-editor-pane--inactive" : ""
            }`}
          >
            <AdminMoviePreview
              movie={previewMovie}
              liveHref={liveHref}
              neighbours={siblingMovies}
            />
          </div>
        </div>

        <footer className="movie-editor-footer">
          <div className="movie-editor-footer__status">
            {busy ? (
              <span>Saving changes…</span>
            ) : isDirty ? (
              <span className="movie-editor-dirty">
                <i aria-hidden="true" /> Unsaved changes
              </span>
            ) : (
              <span>No unsaved changes</span>
            )}
          </div>
          <div className="movie-editor-footer__actions">
            <button
              type="button"
              className="hc-button"
              onClick={requestClose}
              disabled={busy}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="movie-editor-form"
              className="hc-button hc-button--primary"
              disabled={busy || uploadingField !== null}
            >
              {busy
                ? "Saving…"
                : movie === "new"
                  ? "Create movie"
                  : "Save changes"}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

function MovieImageField({
  id,
  label,
  hint,
  aspect,
  value,
  onChange,
  error,
  uploading,
  canUpload,
  disabled,
  onUpload,
}: {
  id: string;
  label: string;
  hint: string;
  aspect: "poster" | "backdrop";
  value: string;
  onChange: (value: string) => void;
  error?: string;
  uploading: boolean;
  canUpload: boolean;
  disabled?: boolean;
  onUpload: (file: File) => void;
}) {
  const [failedUrl, setFailedUrl] = useState("");
  const trimmed = value.trim();
  const showPreview = isValidHttpUrl(trimmed) && failedUrl !== trimmed;
  const loadFailed = isValidHttpUrl(trimmed) && failedUrl === trimmed;
  const errorId = `movie-field-${id}-error`;

  return (
    <div className="movie-field">
      <label htmlFor={`movie-field-${id}-url`}>{label}</label>
      <div
        className={`image-field-preview image-field-preview--${aspect}${
          error || loadFailed ? " image-field-preview--error" : ""
        }`}
      >
        {showPreview ? (
          <img
            src={trimmed}
            alt={`${label} preview`}
            onError={() => setFailedUrl(trimmed)}
          />
        ) : (
          <span className="image-field-preview__empty">
            {uploading
              ? "Uploading…"
              : loadFailed
                ? "Could not load image from this URL"
                : `No ${aspect} yet`}
          </span>
        )}
      </div>
      {loadFailed ? (
        <span className="movie-field__warning">
          The image failed to load. Check that the link is publicly accessible.
        </span>
      ) : null}
      <input
        id={`movie-field-${id}-url`}
        type="url"
        inputMode="url"
        placeholder="https://res.cloudinary.com/…"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
      />
      <div className="image-field-actions">
        {canUpload ? (
          <label className="hc-button image-field-upload-btn">
            {uploading ? "Uploading…" : "Upload image"}
            <input
              type="file"
              accept="image/*"
              disabled={uploading || disabled}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onUpload(file);
                event.target.value = "";
              }}
            />
          </label>
        ) : null}
        {value ? (
          <button
            type="button"
            className="movie-field__link-btn"
            onClick={() => onChange("")}
          >
            Remove
          </button>
        ) : null}
      </div>
      <span className="movie-field__hint">{hint}</span>
      {error ? (
        <span className="movie-field__error" id={errorId}>
          {error}
        </span>
      ) : null}
    </div>
  );
}
