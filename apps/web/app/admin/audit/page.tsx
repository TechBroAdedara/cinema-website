"use client";

import { useState } from "react";
import { useAdmin } from "@/components/admin-context";
import {
  AdminPagination,
  AdminState,
  formatDate,
  type PageMeta,
  useAdminQuery,
} from "@/components/admin-ui";

interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  locationId: string | null;
  before: unknown;
  after: unknown;
  ipAddress: string | null;
  createdAt: string;
  actor: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  } | null;
  location: { id: string; name: string } | null;
}

export default function AdminAuditPage() {
  const { locationId } = useAdmin();
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ page: String(page), limit: "20" });
  if (locationId) params.set("locationId", locationId);
  if (action) params.set("action", action);
  const { data, error, loading, reload } = useAdminQuery<{
    items: AuditEntry[];
    meta: PageMeta;
  }>(`/admin/audit-logs?${params.toString()}`);

  return (
    <section className="admin-page">
      <div className="admin-page__heading">
        <h1>Audit log</h1>
        <button className="hc-button" type="button" onClick={reload}>
          Refresh
        </button>
      </div>
      <form
        className="admin-filters"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
        }}
      >
        <label className="hc-field">
          <span>Action</span>
          <input
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
            placeholder="e.g. settings.update"
          />
        </label>
      </form>
      <AdminState loading={loading} error={error} empty={!data?.items.length}>
        {data && (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Created</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Entity</th>
                    <th>Location</th>
                    <th>IP</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((entry) => (
                    <tr key={entry.id}>
                      <td>{formatDate(entry.createdAt)}</td>
                      <td>
                        {entry.actor
                          ? `${entry.actor.firstName} ${entry.actor.lastName}`
                          : "System"}
                      </td>
                      <td>{entry.action}</td>
                      <td>
                        {entry.entityType}
                        {entry.entityId ? ` / ${entry.entityId}` : ""}
                      </td>
                      <td>{entry.location?.name ?? "—"}</td>
                      <td>{entry.ipAddress ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <AdminPagination meta={data.meta} onChange={setPage} />
          </>
        )}
      </AdminState>
    </section>
  );
}
