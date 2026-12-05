import type { Item, Price } from '../types/price';
import { cleanBrand } from '../services/mappers';
import { getUnitPrice } from './price';

export function formatPrice(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

// 3.5266 + "lb" → "$3.53/lb"
export function formatUnitPrice(amount: number, unit: string): string {
  return `${formatPrice(amount)}/${unit}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Days since a date, with a fraction: 2.5 = two and a half days ago.
export function daysSince(iso: string): number {
  return (Date.now() - new Date(iso).getTime()) / DAY_MS;
}

// How long ago a date was: "today", "2d ago", "3 wks ago".
// long = true spells it out for sentences: "2 days ago", "3 weeks ago".
export function formatTimeAgo(iso: string, long = false): string {
  const days = Math.floor(daysSince(iso));
  if (days <= 0) return 'today';
  if (days < 14) return long ? `${days} ${days === 1 ? 'day' : 'days'} ago` : `${days}d ago`;
  const weeks = Math.floor(days / 7);
  return long ? `${weeks} weeks ago` : `${weeks} wks ago`;
}

// 0.4 → "0.4 mi"
export function formatDistance(miles: number): string {
  return `${miles.toFixed(1)} mi`;
}

// 1.5 + "lb" → "1.5 lb"; returns null when the size is unknown
export function formatSize(size: number | null, unit: string | null): string | null {
  return unit ? (size != null ? `${size} ${unit}` : unit) : null;
}

// "Perdue · 1.5 lb", or just "Perdue" when the size is unknown
export function formatBrandSize(item: Item): string {
  const size = formatSize(item.size, item.sizeUnit);
  return [cleanBrand(item.brand), size].filter(Boolean).join(' · ');
}

// "Key Food · 0.4 mi", or just "Key Food" when the distance is unknown
export function formatStoreLine(price: Price): string {
  if (price.distanceMi == null){
    return price.store;
  }

  return `${price.store} · ${price.distanceMi.toFixed(1)} mi away`
}

// "$3.53/lb" for this item at this price, or null when the size is unknown
export function formatItemUnitPrice(item: Item, price: Price): string | null {
  const unitPrice = getUnitPrice(item, price);
  return unitPrice != null && item.sizeUnit ? formatUnitPrice(unitPrice, item.sizeUnit) : null;
}