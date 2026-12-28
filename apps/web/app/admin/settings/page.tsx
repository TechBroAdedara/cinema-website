"use client";

import { useState } from "react";
import { useAdmin } from "@/components/admin-context";
import { AdminState, formatDate, useAdminQuery } from "@/components/admin-ui";
import { apiRequest } from "@/lib/api";

interface SettingRow {
  key: string;
  value: unknown;
  isSecret: boolean;
  masked: boolean;
  updatedAt: string;
}

export default function AdminSettingsPage() {
  const { notify, can } = useAdmin();
  const settings = useAdminQuery<SettingRow[]>("/admin/settings");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState("");

  async function save(key: string, isSecret: boolean) {
    setBusyKey(key);
    try {
      const raw = drafts[key];
      let value: unknown;
      try {
        value = JSON.parse(raw);
      } catch {
        notify("Enter valid JSON for the setting value.", "error");
        return;
      }
      if (
        isSecret &&
        typeof value === "object" &&
        value !== null &&
        "value" in value
      ) {
        value = { ...(value as Record<string, unknown>) };
      }
      await apiRequest("/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({ key, value }),
      });
      notify(`Saved ${key}.`);
      settings.reload();
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "Unable to save setting.",
        "error",
      );
    } finally {
      setBusyKey("");
    }
  }

  if (!can("settings.manage"))
    return (
      <p className="admin-state" role="alert">
        You do not have permission to manage system settings.
      </p>
    );

  return (
    <section className="admin-page">
      <div className="admin-page__heading">
        <h1>System settings</h1>
        <button className="hc-button" type="button" onClick={settings.reload}>
          Refresh
        </button>
      </div>
      <p>
        Secret values are never returned by the API and are shown as masked.
      </p>
      <AdminState
        loading={settings.loading}
        error={settings.error}
        empty={!settings.data?.length}
        variant="cards"
      >
        {settings.data && (
          <div className="admin-settings">
            {settings.data.map((setting) => (
              <article className="account-panel" key={setting.key}>
                <h2>{setting.key}</h2>
                <span className="hc-status hc-status--neutral">
                  {setting.isSecret ? "Secret — masked" : "Standard"}
                </span>
                <p>Updated {formatDate(setting.updatedAt)}</p>
                <label className="hc-field">
                  <span>Value (JSON)</span>
                  <input
                    placeholder={
                      setting.isSecret
                        ? "Enter new secret JSON to rotate"
                        : undefined
                    }
                    value={
                      setting.isSecret
                        ? (drafts[setting.key] ?? "")
                        : (drafts[setting.key] ??
                          (setting.value == null
                            ? ""
                            : JSON.stringify(setting.value)))
                    }
                    disabled={setting.isSecret && !drafts[setting.key]}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [setting.key]: e.target.value,
                      }))
                    }
                  />
                </label>
                <div className="account-panel__actions">
                  {setting.isSecret ? (
                    <button
                      className="hc-button"
                      type="button"
                      disabled={!drafts[setting.key] || busyKey === setting.key}
                      onClick={() => void save(setting.key, true)}
                    >
                      Rotate secret
                    </button>
                  ) : (
                    <button
                      className="hc-button hc-button--primary"
                      type="button"
                      disabled={busyKey === setting.key}
                      onClick={() => void save(setting.key, false)}
                    >
                      Save setting
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </AdminState>
    </section>
  );
}
