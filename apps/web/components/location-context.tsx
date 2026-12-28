"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import type { CinemaLocation } from "@/lib/types";
import { useGetLocations } from "@/hooks/locations";

const STORAGE_KEY = "heritage-cinema-location";
const LocationContext = createContext<{
  locations: CinemaLocation[];
  selectedLocation: CinemaLocation | null;
  isLocationsLoading: boolean;
  setSelectedLocationId: (id: string) => void;
}>({
  locations: [],
  selectedLocation: null,
  isLocationsLoading: true,
  setSelectedLocationId: () => undefined,
});

export function LocationProvider({ children }: { children: ReactNode }) {
  const { locations, isLoading } = useGetLocations();
  const [selectedId, setSelectedId] = useState("");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && locations.some((location) => location.id === saved)) {
      setSelectedId(saved);
      return;
    }
    if (locations[0]) {
      setSelectedId(locations[0].id);
      window.localStorage.setItem(STORAGE_KEY, locations[0].id);
    }
  }, [locations]);

  const setSelectedLocationId = useCallback(
    (id: string) => {
      if (!locations.some((location) => location.id === id)) return;
      setSelectedId(id);
      window.localStorage.setItem(STORAGE_KEY, id);
      window.dispatchEvent(
        new CustomEvent("cinema-location-changed", { detail: id }),
      );
    },
    [locations],
  );

  const value = useMemo(
    () => ({
      locations,
      selectedLocation:
        locations.find((location) => location.id === selectedId) ?? null,
      isLocationsLoading: isLoading,
      setSelectedLocationId,
    }),
    [locations, selectedId, isLoading, setSelectedLocationId],
  );

  return (
    <LocationContext.Provider value={value}>
      {children}
    </LocationContext.Provider>
  );
}

export function useCinemaLocation() {
  return useContext(LocationContext);
}
