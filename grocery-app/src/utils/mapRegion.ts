import type { Store } from '../types/price';

export type LatLng = { latitude: number; longitude: number };

export type MapRegion = LatLng & { latitudeDelta: number; longitudeDelta: number };

// Where the maps start when we know nothing about the user: Hunter College.
export const DEFAULT_CENTER: LatLng = { latitude: 40.7685, longitude: -73.9646 };

// About a 1-mile-wide view; used when there's only one spot to show.
export const CLOSE_ZOOM = { latitudeDelta: 0.02, longitudeDelta: 0.02 };

export function hasCoordinates(store: Store): store is Store & LatLng {
  return (
    typeof store.latitude === 'number' &&
    typeof store.longitude === 'number' &&
    Number.isFinite(store.latitude) &&
    Number.isFinite(store.longitude)
  );
}

/** A region that shows every point, with some room around the edges. */
export function regionFor(points: LatLng[]): MapRegion {
  if (points.length === 0) return { ...DEFAULT_CENTER, latitudeDelta: 0.06, longitudeDelta: 0.06 };
  if (points.length === 1) return { ...points[0], ...CLOSE_ZOOM };

  const lats = points.map((p) => p.latitude);
  const lngs = points.map((p) => p.longitude);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    // 1.6× leaves room for the pins and the selected store's label.
    latitudeDelta: Math.max((maxLat - minLat) * 1.6, CLOSE_ZOOM.latitudeDelta),
    longitudeDelta: Math.max((maxLng - minLng) * 1.6, CLOSE_ZOOM.longitudeDelta),
  };
}
