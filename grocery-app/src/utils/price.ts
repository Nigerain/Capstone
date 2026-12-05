import type { Item, Price } from '../types/price';

// $5.29 for a 1.5 lb pack → 3.53 per lb.
// Returns null when the size is unknown, since there's nothing to divide by.
export function getUnitPrice(item: Item, price: Price): number | null {
  return item.size ? price.price / item.size : null;
}

export function getStorePrices(item: Item): Price[] {
  const stores = new Map<string, Price>();
  for (const price of item.prices) {
    if (price.confidence == null || !Number.isFinite(price.confidence)) continue;
    const key = price.storeId ?? price.store;
    const current = stores.get(key);
    if (!current || price.confidence > current.confidence!
      || (price.confidence === current.confidence && price.price < current.price)) {
      stores.set(key, price);
    }
  }
  return [...stores.values()];
}

export function getHighestConfidencePrice(item: Item): Price | undefined {
  return getStorePrices(item).sort((a, b) =>
    (b.confidence ?? 0) - (a.confidence ?? 0)
      || a.price - b.price || a.id.localeCompare(b.id),
  )[0];
}

export function getOtherStoreReports(item: Item, selected: Price): Price[] {
  const key = selected.storeId ?? selected.store;
  return item.prices
    .filter((price) => price.id !== selected.id && (price.storeId ?? price.store) === key)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt) || a.price - b.price || a.id.localeCompare(b.id));
}

// The cheapest store for this item, or undefined if nobody has submitted a price yet.
export function getBestPrice(item: Item): Price | undefined {
  return getStorePrices(item).reduce<Price | undefined>(
    (best, p) => (!best || p.price < best.price ? p : best),
    undefined,
  );
}

// For sorting by distance: unknown distances go last.
export function distanceForSorting(price: Price): number {
  return price.distanceMi ?? Number.MAX_SAFE_INTEGER;
}

// The closest store that has a price for this item.
export function getNearestPrice(item: Item): Price | undefined {
  return getStorePrices(item).reduce<Price | undefined>(
    (nearest, p) =>
      !nearest || distanceForSorting(p) < distanceForSorting(nearest) ? p : nearest,
    undefined,
  );
}