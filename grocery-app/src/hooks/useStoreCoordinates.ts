import * as Location from 'expo-location';
import { useEffect, useMemo, useState } from 'react';

import type { Store } from '../types/price';
import { hasCoordinates, type LatLng } from '../utils/mapRegion';

// Addresses already looked up this session (null = the phone found nothing).
const lookedUp = new Map<string, LatLng | null>();

// At most this many lookups per list, so a long list can't hammer the
// phone's geocoder (Apple limits how often apps can call it).
const MAX_LOOKUPS = 10;

// A street address has a house number ("1250 Amsterdam Ave"). Vaguer places
// like "Queens, NY" would put the pin in the middle of a whole borough.
const looksLikeStreetAddress = (text: string) => /\d/.test(text);

/**
 * Stores saved before stores had coordinates only have an address. This asks
 * the phone to turn those addresses into map coordinates, so the stores
 * still get a pin. Stores with no street address stay off the map.
 */
export function useStoreCoordinates(stores: Store[]): Store[] {
  const [lookups, setLookups] = useState(0); // bumps when new results arrive

  const missing = useMemo(
    () =>
      stores
        .filter((s) => !hasCoordinates(s) && s.location && looksLikeStreetAddress(s.location))
        .map((s) => s.location as string)
        .filter((address) => !lookedUp.has(address))
        .slice(0, MAX_LOOKUPS),
    [stores]
  );
  const missingKey = missing.join('|');

  useEffect(() => {
    if (missing.length === 0) return;
    let cancelled = false;
    (async () => {
      for (const address of missing) {
        try {
          const [hit] = await Location.geocodeAsync(address);
          lookedUp.set(address, hit ? { latitude: hit.latitude, longitude: hit.longitude } : null);
        } catch {
          lookedUp.set(address, null);
        }
      }
      if (!cancelled) setLookups((n) => n + 1);
    })();
    return () => {
      cancelled = true;
    };
    // missingKey stands in for missing: same addresses, same key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missingKey]);

  return useMemo(
    () =>
      stores.map((store) => {
        if (hasCoordinates(store) || !store.location) return store;
        const spot = lookedUp.get(store.location);
        return spot ? { ...store, ...spot } : store;
      }),
    // lookups re-runs this when new coordinates come in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stores, lookups]
  );
}
