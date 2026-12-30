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
const CONFIRMED_KEY = "heritage-cinema-location-confirmed";
const LocationContext = createContext<{
  locations: CinemaLocation[];
  selectedLocation: CinemaLocation | null;
  isLocationsLoading: boolean;
  locationConfirmed: boolean;
  confirmLocation: () => void;
  setSelectedLocationId: (id: string) => void;
}>({
  locations: [],
  selectedLocation: null,
  isLocationsLoading: true,
  locationConfirmed: true,
  confirmLocation: () => undefined,
  setSelectedLocationId: () => undefined,
});

export function LocationProvider({ children }: { children: ReactNode }) {
  const { locations, isLoading } = useGetLocations();
  const [selectedId, setSelectedId] = useState("");
  const [locationConfirmed, setLocationConfirmed] = useState(true);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const confirmed = window.localStorage.getItem(CONFIRMED_KEY) === "1";
    if (saved && locations.some((location) => location.id === saved)) {
      setSelectedId(saved);
      setLocationConfirmed(confirmed);
      return;
    }
    if (locations[0]) {
      setSelectedId(locations[0].id);
      setLocationConfirmed(false);
      window.localStorage.setItem(STORAGE_KEY, locations[0].id);
    }
  }, [locations]);

  const setSelectedLocationId = useCallback(
    (id: string) => {
      if (!locations.some((location) => location.id === id)) return;
      setSelectedId(id);
      setLocationConfirmed(true);
      window.localStorage.setItem(STORAGE_KEY, id);
      window.localStorage.setItem(CONFIRMED_KEY, "1");
      window.dispatchEvent(
        new CustomEvent("cinema-location-changed", { detail: id }),
      );
    },
    [locations],
  );

  const confirmLocation = useCallback(() => {
    if (!selectedId) return;
    setLocationConfirmed(true);
    window.localStorage.setItem(CONFIRMED_KEY, "1");
  }, [selectedId]);

  const value = useMemo(
    () => ({
      locations,
      selectedLocation:
        locations.find((location) => location.id === selectedId) ?? null,
      isLocationsLoading: isLoading,
      locationConfirmed,
      confirmLocation,
      setSelectedLocationId,
    }),
    [locations, selectedId, isLoading, locationConfirmed, confirmLocation, setSelectedLocationId],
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
