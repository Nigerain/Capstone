import { queryOptions, useQuery } from '@tanstack/react-query';

import { getPriceDrops } from '../services/priceService';

// Shared with App.tsx, which loads the list during the splash screen so Home
// opens already filled in. Only this queryFn needs to change when the real
// backend endpoint is ready.
export const priceDropsQuery = queryOptions({
  queryKey: ['priceDrops'],
  queryFn: getPriceDrops,
  // Reuse the list for 5 minutes before asking again.
  staleTime: 5 * 60_000,
});

// Price drops near the user, biggest first.
export function usePriceDrops() {
  return useQuery(priceDropsQuery);
}
