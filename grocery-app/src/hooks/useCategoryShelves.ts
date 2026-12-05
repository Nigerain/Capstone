import { useQuery } from '@tanstack/react-query';

import { useAuthStore } from '../store/useAuthStore';
import { groupIntoShelves } from '../constants/categories';
import { getCategoryItems } from '../services/priceService';
import type { Category } from '../types/price';

/**
 * A category's items, already sorted onto shelves (Milk, Eggs, …).
 * The key starts with 'items', so submitting a price (useSubmitPrice)
 * refreshes the category screens too.
 */
export function useCategoryShelves(category: Category) {
  const uid = useAuthStore((s) => s.user?.uid);
  return useQuery({
    queryKey: ['items', 'category', category, uid],
    queryFn: () => getCategoryItems(category),
    select: (items) => groupIntoShelves(category, items),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}
