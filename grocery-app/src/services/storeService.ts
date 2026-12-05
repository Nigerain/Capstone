import { useAuthStore } from '../store/useAuthStore';
import type { Store } from '../types/price';
import { apiPost, apiGet } from './api';
import { getAuthToken } from './auth';

import { getUserCoordinates, calculateStoreDistanceMiles, } from './haversine';

const USE_MOCK_DATA = process.env.EXPO_PUBLIC_USE_MOCK_DATA !== 'false';

type ApiStore = {
  id: string;
  storeName: string;
  storeLocation: string | null;
  latitude: number | null;
  longitude: number | null;
};
// Stores for the Store Picker.
//
// MOCK ONLY for now: the backend has no "list stores" endpoint yet
// (backend/app/api/stores.py is empty). When it exists:
//   1. add ApiStore → Store in mappers.ts (storeName → name, normalizeId(id))
//   2. add getNearbyStores to realPriceService.ts
//   3. switch on USE_MOCK_DATA here, like searchItems in priceService.ts
// Distances should then come from Dixon's haversine helper (layout branch,
// calculateStoreDistanceMiles) using the phone's location.

const MOCK_DELAY = 400;

// Same stores and distances as the mock prices in mockPriceService.ts.
// Coordinates are around Hunter College, so the map has pins in mock mode.
const MOCK_STORES: Store[] = [
  {
    id: 'store-key-food',
    latitude: 40.77294,
    longitude: -73.95968,
    name: 'Key Food',
    distanceMi: 0.4,
    closesAt: '10 PM',
  },
  {
    id: 'store-shoprite',
    latitude: 40.75352,
    longitude: -73.9718,
    name: 'ShopRite',
    distanceMi: 1.1,
    closesAt: '11 PM',
  },
  {
    id: 'store-food-bazaar',
    latitude: 40.75908,
    longitude: -73.94306,
    name: 'Food Bazaar',
    distanceMi: 1.3,
    closesAt: '10 PM',
  },
  {
    id: 'store-whole-foods',
    latitude: 40.78299,
    longitude: -73.99774,
    name: 'Whole Foods',
    distanceMi: 2.0,
    closesAt: '10 PM',
  },
  {
    id: 'store-trader-joes',
    latitude: 40.7566,
    longitude: -74.00776,
    name: "Trader Joe's",
    distanceMi: 2.4,
    closesAt: '9 PM',
  },
  {
    id: 'store-c-town',
    latitude: 40.80799,
    longitude: -73.94562,
    name: 'C-Town',
    distanceMi: 2.9,
    closesAt: '9 PM',
  },
  {
    id: 'store-fairway',
    latitude: 40.71947,
    longitude: -73.94104,
    name: 'Fairway Market',
    distanceMi: 3.6,
    closesAt: '10 PM',
  },
];

export function findMockStore(id: string): Store | undefined {
  return MOCK_STORES.find((store) => store.id === id);
}

// Closest first; stores with no distance go last.
function byDistance(a: Store, b: Store): number {
  return (a.distanceMi ?? Infinity) - (b.distanceMi ?? Infinity);
}

/** Nearby stores, closest first. A query keeps only names that contain it. */
// export async function getNearbyStores(query = ''): Promise<Store[]> {
//   await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY));

//   // Ignore case and apostrophes, so "trader joes" finds "Trader Joe's".
//   const simplify = (text: string) =>
//     text.toLowerCase().replace(/['’]/g, '').trim();
//   const q = simplify(query);

//   return MOCK_STORES.filter((store) => simplify(store.name).includes(q)).sort(
//     byDistance
//   );
// }

export async function getNearbyStores(
  query = ''
): Promise<Store[]> {
  // use mock stores when mock data is enabled
  if (USE_MOCK_DATA) {
    await new Promise((resolve) =>
      setTimeout(resolve, MOCK_DELAY)
    );
    const simplify = (text: string) =>
      text.toLowerCase().replace(/['']/g, '').trim();

    const q = simplify(query);

    return MOCK_STORES.filter((store) => simplify(store.name).includes(q)).sort(byDistance);
  }

  // Use backend

  const q = query.trim();

  // search term needed
  if (!q) return [];

  const token = await getAuthToken();

  if (!token) {
    throw new Error('You must be logged in to search stores.');
  }

  const results = await apiGet<ApiStore[]>(
    `/api/v1/stores/search?q=${encodeURIComponent(q)}`,
    token
  );

  const userLocation = await getUserCoordinates();

  return results.map((store): Store => {
    let distanceMi: number | undefined;

    if (userLocation) {
      try {
        distanceMi = calculateStoreDistanceMiles(
          userLocation.latitude,
          userLocation.longitude,
          store.latitude,
          store.longitude
        ) ?? undefined;
      } catch {
        distanceMi = undefined;
      }
    }
    return {
      id: store.id,
      name: store.storeName,
      location: store.storeLocation,
      latitude: store.latitude ?? null,
      longitude: store.longitude ?? null,
      distanceMi,
    };
  }).sort(byDistance);


}

// Retrieves existing stores from the database based on the users locartion

export async function getStoresByLocation(
  latitude: number,
  longitude: number
): Promise<Store[]>{

  // Maximum radius (miles) to search around the user
  const radiusMiles = 5;

  // 1 latitude = 69 miles
  // Convert the 5 mile radius into degrees
  // get north and south distance
  const latitudeDelta = radiusMiles/69;

  // longitude formula
  // PI / 180 to convert degrees to radians (for math.cos)
  const longitudeDelta = radiusMiles / (69 * Math.cos(latitude * Math.PI / 180));

  // Authentication token
  const token = await getAuthToken();

  if(!token){
    throw new Error('You must be logged in to search stores.');
  }

  // Create the boundaries around the user to see how far to search
  // Prevent excedding latitude and longitude ranges
  // Convert to string for URL query parameters
  const params = new URLSearchParams({
    min_latitude: String(Math.max(-90, latitude - latitudeDelta)), // south
    max_latitude: String(Math.min(90, latitude + latitudeDelta)), // north
    min_longitude: String(Math.max(-180, longitude - longitudeDelta)), // west
    max_longitude: String(Math.min(180, longitude + longitudeDelta)), // east
  });

  // Pass the 4 boundaries as URL query paramters
  const results = await apiGet<ApiStore[]>(
    `/api/v1/stores/nearby?${params.toString()}`,
    token
  );

  // Get the results and exclude stores not in range/without valid distance

  return results.map((store): Store => ({
    id: store.id,
    name: store.storeName,
    location: store.storeLocation,
    latitude: store.latitude ?? null,
    longitude: store.longitude ?? null,
    distanceMi: calculateStoreDistanceMiles(
      latitude,
      longitude,
      store.latitude,
      store.longitude
    ) ?? undefined,
  })).filter(
    store=>
      store.distanceMi !== undefined && store.distanceMi <=radiusMiles
  ).sort(byDistance);
}

/** The store the user is most likely standing in: the closest one. */
// TODO(location): use the phone's location once expo-location is added.
export async function guessStore(): Promise<Store | null> {
  const [closest] = await getNearbyStores();
  return closest ?? null;
}


export type StoreCreate = {
  storeName: string;
  storeLocation: string | null;
  latitude: number | null;
  longitude: number | null;
};

export async function createStore(
  store: StoreCreate
): Promise<{ id: string }> {
  if (!useAuthStore.getState().user) {
    throw new Error('Log in to add a store.');
  }
  const token = await getAuthToken();

  if (!token) {
    throw new Error('You must be logged in to add a store.');
  }

  const result = await apiPost<{ id: string }>(
    '/api/v1/stores',
    store,
    token
  );
  if (!result.id) throw new Error('The server did not return the saved store. Please try again.');
  return result;

}