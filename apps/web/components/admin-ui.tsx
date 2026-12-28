"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { apiRequest } from "@/lib/api";
import {
  AdminCardsSkeleton,
  AdminDashboardSkeleton,
  AdminDetailSkeleton,
  AdminTableSkeleton,
} from "./skeletons";

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
}

export function useAdminQuery<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(path));
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) {
      setData(null);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    apiRequest<T>(path)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((reason: unknown) => {
        if (active) {
          setData(null);
          setError(
            reason instanceof Error ? reason.message : "Unable to load data.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { data, error, loading, reload };
}

export function AdminState({
  loading,
  error,
  empty,
  variant = "table",
  children,
}: {
  loading: boolean;
  error?: string;
  empty?: boolean;
  variant?: "table" | "dashboard" | "cards" | "detail";
  children: ReactNode;
}) {
  if (loading) {
    if (variant === "dashboard") return <AdminDashboardSkeleton />;
    if (variant === "cards") return <AdminCardsSkeleton />;
    if (variant === "detail") return <AdminDetailSkeleton />;
    return <AdminTableSkeleton />;
  }
  if (error)
    return (
      <p className="admin-state admin-state--error" role="alert">
        {error}
      </p>
    );
  if (empty) return <p className="admin-state">No records found.</p>;
  return <>{children}</>;
}

export function AdminPagination({
  meta,
  onChange,
}: {
  meta: PageMeta;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(meta.total / meta.limit));
  return (
    <div className="admin-pagination">
      <span>
        Page {meta.page} of {pages} ({meta.total} records)
      </span>
      <div className="admin-pagination__actions">
        <button
          className="hc-button"
          type="button"
          disabled={meta.page <= 1}
          onClick={() => onChange(meta.page - 1)}
        >
          Previous
        </button>
        <button
          className="hc-button"
          type="button"
          disabled={meta.page >= pages}
          onClick={() => onChange(meta.page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function AdminToast({
  message,
  tone,
  onDismiss,
}: {
  message: string;
  tone: "success" | "error";
  onDismiss: () => void;
}) {
  if (!message) return null;
  return (
    <div className={`admin-toast admin-toast--${tone}`} role="status">
      <span>{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
      >
        ×
      </button>
    </div>
  );
}

export function AdminDialog({
  title,
  open,
  onClose,
  children,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="admin-dialog-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="admin-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="admin-dialog__header">
          <h2>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close dialog">
            ×
          </button>
        </header>
        <div className="admin-dialog__body">{children}</div>
      </div>
    </div>
  );
}

export function formatMoney(amountMinor: number, currency = "NGN") {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency }).format(
    amountMinor / 100,
  );
}

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-NG");
}
