"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ConcessionCategory, ConcessionItem } from "@/hooks/concessions";
import { apiRequest, ApiError } from "@/lib/api";
import { useAdmin, type AdminLocation } from "./admin-context";
import { useAdminQuery } from "./admin-ui";
import { AdminConcessionPreview } from "./admin-concession-preview";
import {
  CONCESSION_CATEGORIES,
  concessionCategoryLabel,
  concessionFallbackPhoto,
} from "./concessions-menu";

type Row = Record<string, unknown> & { id: string };

type ConcessionFormValues = {
  locationId: string;
  sku: string;
  name: string;
  category: ConcessionCategory;
  price: string;
  description: string;
  imageUrl: string;
  stockLimit: string;
  isAvailable: boolean;
};

type FieldKey = keyof ConcessionFormValues;

const CATEGORIES: ConcessionCategory[] = [
  "POPCORN",
  "DRINK",
  "SNACK",
  "COMBO",
  "OTHER",
];

function asText(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function isCategory(value: unknown): value is ConcessionCategory {
  return typeof value === "string" && CATEGORIES.includes(value as ConcessionCategory);
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function slugifySku(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function cleanSkuInput(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s+/g, "-")
    .replace(/[^A-Z0-9-_]/g, "")
    .slice(0, 64);
}

function priceToMinor(raw: string): number | null {
  const cleaned = raw.replace(/[,\s₦]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const minor = Math.round(Number(cleaned) * 100);
  if (!Number.isSafeInteger(minor) || minor < 1 || minor > 2_147_483_647) return null;
  return minor;
}

function formatMoney(minor: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: currency || "NGN",
    }).format(minor / 100);
  } catch {
    return `${currency || "NGN"} ${(minor / 100).toFixed(2)}`;
  }
}

function buildInitialValues(
  item: Row | "new",
  defaultBranchId: string,
): ConcessionFormValues {
  if (item === "new") {
    return {
      locationId: defaultBranchId,
      sku: "",
      name: "",
      category: "POPCORN",
      price: "",
      description: "",
      imageUrl: "",
      stockLimit: "",
      isAvailable: false,
    };
  }
  const minor = typeof item.amountMinor === "number" ? item.amountMinor : 0;
  return {
    locationId: asText(item.locationId) || defaultBranchId,
    sku: asText(item.sku),
    name: asText(item.name),
    category: isCategory(item.category) ? item.category : "OTHER",
    price: minor > 0 ? String(Number((minor / 100).toFixed(2))) : "",
    description: asText(item.description),
    imageUrl: asText(item.imageUrl),
    stockLimit: typeof item.stockLimit === "number" ? String(item.stockLimit) : "",
    isAvailable: Boolean(item.isAvailable),
  };
}

export function AdminConcessionEditor({
  item,
  defaultBranchId,
  orderingEnabledOverride,
  onClose,
  onSaved,
}: {
  item: Row | "new";
  defaultBranchId: string;
  orderingEnabledOverride?: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { locations, can, notify } = useAdmin();
  const [initialValues] = useState(() =>
    buildInitialValues(item, defaultBranchId),
  );
  const [values, setValues] = useState(initialValues);
  const [skuTouched, setSkuTouched] = useState(item !== "new");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FieldKey, string>>
  >({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [mobilePane, setMobilePane] = useState<"form" | "preview">("form");
  const formRef = useRef<HTMLFormElement>(null);
  const formPaneRef = useRef<HTMLDivElement>(null);

  const initialSnapshot = useMemo(
    () => JSON.stringify(initialValues),
    [initialValues],
  );
  const isDirty = JSON.stringify(values) !== initialSnapshot;

  const requestClose = useCallback(() => {
    if (busy || uploading) return;
    if (
      isDirty &&
      !window.confirm("Discard the unsaved changes to this concession item?")
    ) {
      return;
    }
    onClose();
  }, [busy, uploading, isDirty, onClose]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy && !uploading) {
        event.preventDefault();
        requestClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [busy, uploading, requestClose]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const selectedLocation: AdminLocation | undefined = useMemo(
    () => locations.find((location) => location.id === values.locationId),
    [locations, values.locationId],
  );
  const currency =
    selectedLocation?.currency ||
    (item !== "new" ? asText(item.currency) : "") ||
    "NGN";
  const locationName = selectedLocation?.name || "this cinema";
  const orderingEnabled =
    typeof orderingEnabledOverride === "boolean"
      ? orderingEnabledOverride
      : typeof selectedLocation?.concessionOrderingEnabled === "boolean"
        ? selectedLocation.concessionOrderingEnabled
        : null;

  const branchItemsQuery = useAdminQuery<ConcessionItem[]>(
    values.locationId
      ? `/concessions?locationId=${encodeURIComponent(values.locationId)}`
      : null,
  );

  function setField<K extends FieldKey>(key: K, value: ConcessionFormValues[K]) {
    setValues((old) => ({ ...old, [key]: value }));
    setFieldErrors((old) => {
      if (!old[key]) return old;
      const next = { ...old };
      delete next[key];
      return next;
    });
  }

  function handleNameChange(name: string) {
    setValues((old) => ({
      ...old,
      name,
      sku: skuTouched ? old.sku : slugifySku(name),
    }));
    setFieldErrors((old) => {
      if (!old.name && (skuTouched || !old.sku)) return old;
      const next = { ...old };
      delete next.name;
      if (!skuTouched) delete next.sku;
      return next;
    });
  }

  function validateForm(): Partial<Record<FieldKey, string>> {
    const next: Partial<Record<FieldKey, string>> = {};
    if (!values.locationId) next.locationId = "Choose a cinema branch.";

    const name = values.name.trim();
    if (!name) next.name = "Item name is required.";
    else if (name.length > 160)
      next.name = "Item name must be 160 characters or fewer.";

    const sku = values.sku.trim();
    if (!sku) next.sku = "SKU is required (or click Generate from name).";
    else if (sku.length > 64)
      next.sku = "SKU must be 64 characters or fewer.";

    if (!values.price.trim()) next.price = "Price is required.";
    else if (priceToMinor(values.price) === null) {
      next.price =
        "Enter a price greater than zero with up to 2 decimals (e.g. 2000 or 2000.50).";
    }

    const stock = values.stockLimit.trim();
    if (stock && !/^\d+$/.test(stock)) {
      next.stockLimit = "Stock limit must be a whole number of 0 or more.";
    } else if (stock && Number(stock) > 2_147_483_647) {
      next.stockLimit = "Stock limit is too large.";
    }

    if (values.description.length > 1000)
      next.description = "Description must be 1000 characters or fewer.";

    const image = values.imageUrl.trim();
    if (image) {
      if (!isValidHttpUrl(image))
        next.imageUrl = "Enter a full image URL starting with https://";
      else if (image.length > 2048)
        next.imageUrl = "Image URL must be 2048 characters or fewer.";
    }

    return next;
  }

  async function save() {
    if (busy || uploading) return;
    const nextErrors = validateForm();
    if (Object.keys(nextErrors).length) {
      setFieldErrors(nextErrors);
      setError("Please correct the highlighted fields before saving.");
      focusFirstInvalid();
      return;
    }

    const description = values.description.trim();
    const imageUrl = values.imageUrl.trim();
    const stockLimit = values.stockLimit.trim();
    const payload: Record<string, unknown> = {
      sku: values.sku.trim(),
      name: values.name.trim(),
      category: values.category,
      amountMinor: priceToMinor(values.price)!,
      description: description || null,
      imageUrl: imageUrl || null,
      isAvailable: values.isAvailable,
      stockLimit: stockLimit ? Number(stockLimit) : null,
    };

    setBusy(true);
    setError("");
    setFieldErrors({});
    try {
      if (item === "new") {
        await apiRequest("/concessions", {
          method: "POST",
          body: JSON.stringify({ ...payload, locationId: values.locationId }),
        });
        notify(
          values.isAvailable
            ? "Concession item created and available at this branch."
            : "Concession item created (hidden from guests until marked available).",
        );
      } else {
        await apiRequest(
          `/concessions/${encodeURIComponent(item.id)}?locationId=${encodeURIComponent(values.locationId)}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          },
        );
        notify("Concession item saved.");
      }
      onSaved();
    } catch (cause) {
      const mapped: Partial<Record<FieldKey, string>> = {};
      const other: string[] = [];
      let skuConflict = false;
      if (cause instanceof ApiError) {
        if (cause.status === 409) skuConflict = true;
        for (const detail of cause.details) {
          const rawKey = detail.path.split(".")[0];
          const key = (rawKey === "amountMinor" ? "price" : rawKey) as FieldKey;
          if (Object.hasOwn(initialValues, key)) {
            mapped[key] = mapped[key]
              ? `${mapped[key]} ${detail.message}`
              : detail.message;
          } else {
            other.push(detail.message);
          }
        }
      }
      if (skuConflict) {
        mapped.sku =
          "An item with this SKU already exists at this cinema. Use a different SKU, or edit the existing item instead.";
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
          (cause instanceof Error ? cause.message : "Unable to save the item."),
      );
      focusFirstInvalid();
    } finally {
      setBusy(false);
    }
  }

  function focusFirstInvalid() {
    formPaneRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => {
      formRef.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"]')
        ?.focus();
    }, 50);
  }

  async function uploadImage(file: File) {
    if (file.size > 15 * 1024 * 1024) {
      setFieldErrors((old) => ({
        ...old,
        imageUrl: "Please choose an image smaller than 15 MB.",
      }));
      return;
    }
    setUploading(true);
    setFieldErrors((old) => {
      const next = { ...old };
      delete next.imageUrl;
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
        body: JSON.stringify({ folder: "general", resourceType: "image" }),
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
      setField("imageUrl", result.secure_url);
    } catch (cause) {
      setFieldErrors((old) => ({
        ...old,
        imageUrl:
          cause instanceof Error ? cause.message : "Image upload failed.",
      }));
    } finally {
      setUploading(false);
    }
  }

  const parsedMinor = priceToMinor(values.price);
  const previewItem: ConcessionItem = {
    id: item === "new" ? "concession-preview-new" : item.id,
    locationId: values.locationId,
    sku: values.sku.trim() || "PREVIEW",
    name: values.name.trim() || "Untitled concession",
    description: values.description.trim() || null,
    imageUrl: isValidHttpUrl(values.imageUrl) ? values.imageUrl.trim() : null,
    category: values.category,
    amountMinor: parsedMinor ?? 0,
    currency,
    isAvailable: values.isAvailable,
    stockLimit: values.stockLimit.trim() ? Number(values.stockLimit) : null,
  };

  const savedLive =
    item !== "new" &&
    Boolean(item.isAvailable) &&
    orderingEnabled !== false &&
    Boolean(item.locationId);

  function renderFieldError(key: FieldKey) {
    const message = fieldErrors[key];
    if (!message) return null;
    return (
      <span className="movie-field__error" id={`concession-${key}-error`}>
        {message}
      </span>
    );
  }

  function fieldAccessibility(key: FieldKey) {
    return {
      "aria-invalid": Boolean(fieldErrors[key]),
      "aria-describedby": fieldErrors[key]
        ? `concession-${key}-error`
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
        aria-labelledby="concession-editor-title"
      >
        <header className="admin-dialog__header movie-editor-header">
          <div>
            <h2 id="concession-editor-title">
              {item === "new"
                ? "Add concession item"
                : `Edit concession${values.name.trim() ? `: ${values.name.trim()}` : ""}`}
            </h2>
            <p>
              {item === "new"
                ? "Create a food or drink item and preview how guests will see it as you type."
                : "Edit the details below. Guests only see changes after you save."}
            </p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            disabled={busy}
            aria-label="Close concession editor"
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
              mobilePane === "preview" ? " movie-editor-pane--inactive" : ""
            }`}
          >
            <form
              id="concession-editor-form"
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
                  <h3>Item details</h3>
                  <p>Name, category and description shown on the menu.</p>
                </div>

                <div className="movie-field">
                  {item === "new" ? (
                    <>
                      <label htmlFor="concession-field-locationId">
                        Cinema branch{" "}
                        <span className="movie-field__required">*</span>
                      </label>
                      <select
                        id="concession-field-locationId"
                        value={values.locationId}
                        onChange={(event) =>
                          setField("locationId", event.target.value)
                        }
                        {...fieldAccessibility("locationId")}
                      >
                        {!values.locationId ? (
                          <option value="">Select a cinema…</option>
                        ) : null}
                        {locations.map((location) => (
                          <option key={location.id} value={location.id}>
                            {location.name} ({location.branchCode})
                          </option>
                        ))}
                      </select>
                      {renderFieldError("locationId")}
                    </>
                  ) : (
                    <div className="concession-editor-branch-note">
                      <strong>
                        Branch menu: {locationName}
                        {selectedLocation?.branchCode
                          ? ` (${selectedLocation.branchCode})`
                          : ""}
                      </strong>
                      <span>
                        Items belong to one branch. Use “Sync menu” on the
                        Concessions page to copy items to other branches.
                      </span>
                    </div>
                  )}
                </div>

                <div className="movie-field">
                  <label htmlFor="concession-field-name">
                    Item name <span className="movie-field__required">*</span>
                  </label>
                  <input
                    id="concession-field-name"
                    type="text"
                    autoFocus
                    maxLength={160}
                    placeholder="e.g. Classic popcorn"
                    value={values.name}
                    onChange={(event) => handleNameChange(event.target.value)}
                    {...fieldAccessibility("name")}
                  />
                  {renderFieldError("name")}
                </div>

                <div className="movie-field">
                  <div className="movie-field__label-row">
                    <span id="concession-category-label">Category</span>
                  </div>
                  <div
                    className="genre-chip-group"
                    role="group"
                    aria-labelledby="concession-category-label"
                  >
                    {CONCESSION_CATEGORIES.map((entry) => (
                      <button
                        key={entry.value}
                        type="button"
                        className="genre-chip"
                        aria-pressed={values.category === entry.value}
                        onClick={() => setField("category", entry.value)}
                      >
                        {entry.label}
                      </button>
                    ))}
                  </div>
                  <span className="movie-field__hint">
                    Guests can filter the Food &amp; drinks page by this category.
                  </span>
                  {renderFieldError("category")}
                </div>

                <div className="movie-field">
                  <label htmlFor="concession-field-description">
                    Description{" "}
                    <span className="movie-field__counter">
                      {values.description.length}/1000
                    </span>
                  </label>
                  <textarea
                    id="concession-field-description"
                    rows={3}
                    maxLength={1000}
                    placeholder="Short, appetising description (optional)"
                    value={values.description}
                    onChange={(event) =>
                      setField("description", event.target.value)
                    }
                    {...fieldAccessibility("description")}
                  />
                  {renderFieldError("description")}
                </div>

                <div className="movie-field">
                  <div className="movie-field__label-row">
                    <label htmlFor="concession-field-sku">
                      SKU <span className="movie-field__required">*</span>
                    </label>
                    <button
                      type="button"
                      className="movie-field__link-btn"
                      onClick={() => {
                        const generated = slugifySku(
                          values.name || values.category,
                        );
                        setSkuTouched(true);
                        setField("sku", generated);
                      }}
                    >
                      Generate from name
                    </button>
                  </div>
                  <input
                    id="concession-field-sku"
                    type="text"
                    maxLength={64}
                    placeholder="e.g. CLASSIC-POPCORN"
                    value={values.sku}
                    onChange={(event) => {
                      setSkuTouched(true);
                      setField("sku", cleanSkuInput(event.target.value));
                    }}
                    {...fieldAccessibility("sku")}
                  />
                  <span className="movie-field__hint">
                    Unique per branch. Syncing matches items across branches by
                    SKU — keep SKUs consistent across branches.
                  </span>
                  {item !== "new" && values.sku !== asText(item.sku) ? (
                    <span className="movie-field__warning">
                      Changing the SKU means future syncs treat this as a
                      different item at other branches.
                    </span>
                  ) : null}
                  {renderFieldError("sku")}
                </div>
              </section>

              <section className="movie-form-section">
                <div className="movie-form-section__heading">
                  <h3>Photo, price &amp; stock</h3>
                  <p>How the item looks and how much guests pay.</p>
                </div>

                <ConcessionImageField
                  value={values.imageUrl}
                  category={values.category}
                  sku={values.sku}
                  error={fieldErrors.imageUrl}
                  uploading={uploading}
                  canUpload={can("media.sign")}
                  disabled={busy}
                  onChange={(value) => setField("imageUrl", value)}
                  onUpload={(file) => void uploadImage(file)}
                />

                <div className="movie-form-grid">
                  <div className="movie-field">
                    <label htmlFor="concession-field-price">
                      Price ({currency}){" "}
                      <span className="movie-field__required">*</span>
                    </label>
                    <div className="slug-input-group concession-price-group">
                      <span className="slug-input-group__prefix">
                        {currency === "NGN" ? "₦" : currency}
                      </span>
                      <input
                        id="concession-field-price"
                        type="text"
                        inputMode="decimal"
                        placeholder="2000"
                        value={values.price}
                        onChange={(event) =>
                          setField("price", event.target.value)
                        }
                        {...fieldAccessibility("price")}
                      />
                    </div>
                    <span className="movie-field__hint">
                      {parsedMinor !== null
                        ? `Guests see ${formatMoney(parsedMinor, currency)}`
                        : "Enter the amount in normal currency units (not kobo)."}
                    </span>
                    {renderFieldError("price")}
                  </div>

                  <div className="movie-field">
                    <label htmlFor="concession-field-stockLimit">
                      Stock limit
                    </label>
                    <input
                      id="concession-field-stockLimit"
                      type="number"
                      min={0}
                      max={2147483647}
                      step={1}
                      placeholder="Unlimited"
                      value={values.stockLimit}
                      onChange={(event) =>
                        setField("stockLimit", event.target.value)
                      }
                      {...fieldAccessibility("stockLimit")}
                    />
                    <span className="movie-field__hint">
                      Leave blank for unlimited. 0 marks the item sold out.
                    </span>
                    {renderFieldError("stockLimit")}
                  </div>
                </div>
              </section>

              <section className="movie-form-section">
                <div className="movie-form-section__heading">
                  <h3>Availability</h3>
                  <p>Control whether guests can see and order this item.</p>
                </div>

                <label
                  className="movie-switch-row"
                  htmlFor="concession-field-isAvailable"
                >
                  <input
                    id="concession-field-isAvailable"
                    type="checkbox"
                    className="movie-switch"
                    checked={values.isAvailable}
                    onChange={(event) =>
                      setField("isAvailable", event.target.checked)
                    }
                  />
                  <span className="movie-switch-row__text">
                    <strong>Available for ordering</strong>
                    <span>
                      {values.isAvailable
                        ? "Shown on the public Food & drinks page and in cart ordering once saved."
                        : "Hidden from guests. Only admins can see this item until switched on."}
                    </span>
                  </span>
                </label>

                {orderingEnabled === false ? (
                  <p className="concession-editor-ordering-warning" role="note">
                    Online concession ordering is currently turned off for{" "}
                    {locationName}. Even available items won’t appear publicly
                    until branch concession ordering is enabled.
                  </p>
                ) : null}
              </section>
            </form>
          </div>

          <div
            className={`movie-editor-preview-pane${
              mobilePane === "form" ? " movie-editor-pane--inactive" : ""
            }`}
          >
            <AdminConcessionPreview
              item={previewItem}
              locationName={locationName}
              orderingEnabled={orderingEnabled}
              siblings={branchItemsQuery.data ?? []}
              savedLive={savedLive}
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
              form="concession-editor-form"
              className="hc-button hc-button--primary"
              disabled={busy || uploading}
            >
              {busy
                ? "Saving…"
                : item === "new"
                  ? "Create item"
                  : "Save changes"}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

function ConcessionImageField({
  value,
  category,
  sku,
  error,
  uploading,
  canUpload,
  disabled,
  onChange,
  onUpload,
}: {
  value: string;
  category: ConcessionCategory;
  sku: string;
  error?: string;
  uploading: boolean;
  canUpload: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
  onUpload: (file: File) => void;
}) {
  const [failedUrl, setFailedUrl] = useState("");
  const trimmed = value.trim();
  const validUrl = isValidHttpUrl(trimmed);
  const showCustom = validUrl && failedUrl !== trimmed;
  const loadFailed = validUrl && failedUrl === trimmed;
  const errorId = "concession-imageUrl-error";
  const fallback = concessionFallbackPhoto({ sku: sku || "PREVIEW", category });

  return (
    <div className="movie-field">
      <div className="movie-field__label-row">
        <label htmlFor="concession-field-imageUrl">Item photo</label>
        {!trimmed ? (
          <span className="movie-field__hint">Using default photo</span>
        ) : null}
      </div>
      <div
        className={`image-field-preview image-field-preview--concession${
          error || loadFailed ? " image-field-preview--error" : ""
        }`}
      >
        {showCustom ? (
          <img
            src={trimmed}
            alt="Concession preview"
            onError={() => setFailedUrl(trimmed)}
          />
        ) : loadFailed || (trimmed && !validUrl) ? (
          <span className="image-field-preview__empty">
            {trimmed && !validUrl
              ? "Enter a complete https:// URL to preview your photo"
              : "Could not load image from this URL"}
          </span>
        ) : (
          <img
            src={fallback}
            alt={`Default ${concessionCategoryLabel(category)} photo`}
          />
        )}
      </div>
      {loadFailed ? (
        <span className="movie-field__warning">
          The image failed to load. Check that the link is publicly accessible, or
          remove it to use the default {concessionCategoryLabel(category)} photo.
        </span>
      ) : (
        <span className="movie-field__hint">
          {trimmed
            ? "Your uploaded or linked photo is shown on the menu card."
            : `No photo set — guests see the built-in ${concessionCategoryLabel(category)} photo above.`}
        </span>
      )}
      <input
        id="concession-field-imageUrl"
        type="url"
        inputMode="url"
        placeholder="https://res.cloudinary.com/… (optional)"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
      />
      <div className="image-field-actions">
        {canUpload ? (
          <label className="hc-button image-field-upload-btn">
            {uploading ? "Uploading…" : "Upload photo"}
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
            Remove (use default photo)
          </button>
        ) : null}
      </div>
      {error ? (
        <span className="movie-field__error" id={errorId}>
          {error}
        </span>
      ) : null}
    </div>
  );
}
