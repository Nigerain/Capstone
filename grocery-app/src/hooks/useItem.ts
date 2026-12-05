import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuthStore } from '../store/useAuthStore';
import { getItemById } from '../services/priceService';
import type { Item } from '../types/price';

// Look through every cached search result for this item.
function findInSearchCache(queryClient: QueryClient, itemId: string, uid: string | undefined): Item | undefined {
  const searches = queryClient.getQueriesData<Item[]>({ queryKey: ['items', 'search'] });
  for (const [key, items] of searches) {
    if (key[3] !== uid) continue;
    const match = items?.find((item) => item.id === itemId);
    if (match) return match;
  }
  return undefined;
}

export function useItem(itemId: string) {
  const queryClient = useQueryClient();
  const uid = useAuthStore((s) => s.user?.uid);

  return useQuery({
    queryKey: ['items', 'detail', itemId, uid],
    queryFn: () => getItemById(itemId),
    staleTime: 60_000,
    refetchOnMount: 'always',
    refetchInterval: 60_000,
    // Show the item instantly if a search already loaded it.
    initialData: () => findInSearchCache(queryClient, itemId, uid),
  });
}