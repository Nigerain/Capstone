import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useAuthStore } from '../store/useAuthStore';
import { searchItems } from '../services/priceService';

export function useSearchItems(query: string) {
  const trimmed = query.trim();
  const uid = useAuthStore((s) => s.user?.uid);

  return useQuery({
    // Lowercased so "Chicken" and "chicken" share one cached result.
    queryKey: ['items', 'search', trimmed.toLowerCase(), uid],
    queryFn: () => searchItems(trimmed),
    enabled: trimmed.length > 0,
    // While a new search loads, keep showing the previous results instead of a blank list.
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[3] === uid ? keepPreviousData(previousData) : undefined,
    // Reuse a result for 1 minute before searching again.
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}