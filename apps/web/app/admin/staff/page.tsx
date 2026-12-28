"use client";

import { useState } from "react";
import { useAdmin } from "@/components/admin-context";
import { AdminState, formatDate, useAdminQuery } from "@/components/admin-ui";
import { apiRequest } from "@/lib/api";

interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: string;
  createdAt: string;
  roles: { role: { name: string }; locationId: string | null }[];
  locationAssignments: { locationId: string; status: string }[];
}

interface AdminRole {
  id: string;
  name: string;
  description: string | null;
  permissions: { permission: { key: string } }[];
}

interface AdminPermission {
  id: string;
  key: string;
  description: string | null;
}

export default function AdminStaffPage() {
  const { locations, notify, can } = useAdmin();
  const users = useAdminQuery<AdminUser[]>("/admin/users");
  const roles = useAdminQuery<AdminRole[]>("/admin/roles");
  const permissions = useAdminQuery<AdminPermission[]>("/admin/permissions");
  const [userId, setUserId] = useState("");
  const [location, setLocation] = useState("");
  const [roleId, setRoleId] = useState("");
  const [permissionId, setPermissionId] = useState("");
  const [effect, setEffect] = useState<"GRANT" | "DENY">("GRANT");
  const [busy, setBusy] = useState(false);

  async function submit(action: "location" | "role" | "permission") {
    if (!userId) {
      notify("Select a user first.", "error");
      return;
    }
    setBusy(true);
    try {
      if (action === "location") {
        if (!location || !roleId)
          throw new Error("Select a location and a primary role.");
        await apiRequest(`/admin/users/${userId}/locations`, {
          method: "POST",
          body: JSON.stringify({
            userId,
            locationId: location,
            primaryRoleId: roleId,
          }),
        });
        notify("Location assignment saved.");
      } else if (action === "role") {
        if (!roleId) throw new Error("Select a role.");
        await apiRequest(`/admin/users/${userId}/roles`, {
          method: "POST",
          body: JSON.stringify({
            userId,
            roleId,
            locationId: location || null,
          }),
        });
        notify("Role granted.");
      } else {
        if (!permissionId) throw new Error("Select a permission.");
        await apiRequest(`/admin/users/${userId}/permissions`, {
          method: "POST",
          body: JSON.stringify({
            userId,
            permissionId,
            locationId: location || null,
            effect,
          }),
        });
        notify("Permission override saved.");
      }
      users.reload();
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "Unable to save changes.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!can("roles.manage"))
    return (
      <p className="admin-state" role="alert">
        You do not have permission to manage staff and roles.
      </p>
    );

  return (
    <section className="admin-page">
      <div className="admin-page__heading">
        <h1>Staff and roles</h1>
        <button
          className="hc-button"
          type="button"
          onClick={() => {
            users.reload();
            roles.reload();
            permissions.reload();
          }}
        >
          Refresh
        </button>
      </div>
      <AdminState
        loading={users.loading}
        error={users.error}
        empty={!users.data?.length}
      >
        {users.data && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th>Roles</th>
                  <th>Locations</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {users.data.map((u) => (
                  <tr key={u.id}>
                    <td>
                      {u.firstName} {u.lastName}
                    </td>
                    <td>{u.email}</td>
                    <td>{u.status}</td>
                    <td>
                      {u.roles
                        .map(
                          (r) =>
                            `${r.role.name}${r.locationId ? " (scoped)" : ""}`,
                        )
                        .join(", ") || "—"}
                    </td>
                    <td>
                      {u.locationAssignments
                        .map((a) => a.locationId)
                        .join(", ") || "—"}
                    </td>
                    <td>{formatDate(u.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminState>
      <div className="account-panel admin-assignment">
        <h2>Assign roles, locations, and permission overrides</h2>
        <div className="admin-fields">
          <label className="hc-field">
            <span>User</span>
            <select value={userId} onChange={(e) => setUserId(e.target.value)}>
              <option value="">Select user…</option>
              {users.data?.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.email}
                </option>
              ))}
            </select>
          </label>
          <label className="hc-field">
            <span>Location (optional for role/override)</span>
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            >
              <option value="">Global</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <label className="hc-field">
            <span>Role</span>
            <select value={roleId} onChange={(e) => setRoleId(e.target.value)}>
              <option value="">Select role…</option>
              {roles.data?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="hc-field">
            <span>Permission</span>
            <select
              value={permissionId}
              onChange={(e) => setPermissionId(e.target.value)}
            >
              <option value="">Select permission…</option>
              {permissions.data?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.key}
                </option>
              ))}
            </select>
          </label>
          <label className="hc-field">
            <span>Override effect</span>
            <select
              value={effect}
              onChange={(e) => setEffect(e.target.value as "GRANT" | "DENY")}
            >
              <option value="GRANT">GRANT</option>
              <option value="DENY">DENY</option>
            </select>
          </label>
        </div>
        <div className="account-panel__actions">
          <button
            className="hc-button hc-button--primary"
            type="button"
            disabled={busy}
            onClick={() => void submit("location")}
          >
            Assign to location
          </button>
          <button
            className="hc-button"
            type="button"
            disabled={busy}
            onClick={() => void submit("role")}
          >
            Grant role
          </button>
          <button
            className="hc-button"
            type="button"
            disabled={busy}
            onClick={() => void submit("permission")}
          >
            Save override
          </button>
        </div>
      </div>
    </section>
  );
}
