"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { AuthenticatedUser } from "@cinema/shared-types";
import { apiRequest } from "@/lib/api";
import { AdminToast } from "./admin-ui";

export interface AdminLocation {
  id: string;
  name: string;
  branchCode: string;
  currency?: string;
  concessionOrderingEnabled?: boolean;
  status?: string;
}

interface AdminContextValue {
  principal: AuthenticatedUser | null;
  locations: AdminLocation[];
  locationId: string;
  loading: boolean;
  setLocationId: (value: string) => void;
  notify: (message: string, tone?: "success" | "error") => void;
  can: (permission: string) => boolean;
}

const AdminContext = createContext<AdminContextValue>({
  principal: null,
  locations: [],
  locationId: "",
  loading: true,
  setLocationId: () => {},
  notify: () => {},
  can: () => false,
});

export function useAdmin() {
  return useContext(AdminContext);
}

export function AdminProvider({ children }: { children: ReactNode }) {
  const [principal, setPrincipal] = useState<AuthenticatedUser | null>(null);
  const [locations, setLocations] = useState<AdminLocation[]>([]);
  const [locationId, setLocationId] = useState("");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{
    message: string;
    tone: "success" | "error";
  }>({ message: "", tone: "success" });
  const [error, setError] = useState("");

  const notify = useCallback(
    (message: string, tone: "success" | "error" = "success") => {
      setToast({ message, tone });
    },
    [],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      apiRequest<AuthenticatedUser>("/auth/me"),
      apiRequest<AdminLocation[]>("/locations"),
    ])
      .then(([me, allLocations]) => {
        if (!active) return;
        setPrincipal(me);
        const allowed = me.isSuperAdmin
          ? allLocations
          : allLocations.filter((loc) => me.locationIds.includes(loc.id));
        setLocations(allowed);
        setLocationId(allowed[0]?.id ?? "");
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Authentication is required.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const can = useCallback(
    (permission: string) => {
      if (!principal) return false;
      if (
        locationId &&
        principal.locationDeniedPermissions[locationId]?.includes(permission)
      )
        return false;
      return Boolean(
        principal.isSuperAdmin ||
        principal.permissions.includes(permission) ||
        (locationId &&
          principal.locationPermissions[locationId]?.includes(permission)),
      );
    },
    [principal, locationId],
  );

  return (
    <AdminContext.Provider
      value={{
        principal,
        locations,
        locationId,
        loading,
        setLocationId,
        notify,
        can,
      }}
    >
      <AdminToast
        message={toast.message}
        tone={toast.tone}
        onDismiss={() => setToast({ message: "", tone: "success" })}
      />
      {error ? (
        <section className="account-panel">
          <h1>Administration access</h1>
          <p role="alert">{error}</p>
        </section>
      ) : (
        children
      )}
    </AdminContext.Provider>
  );
}
