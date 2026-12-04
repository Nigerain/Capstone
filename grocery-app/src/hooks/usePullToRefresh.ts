import { useCallback, useState } from 'react';

// For a list's RefreshControl: shows the spinner only while the user's own
// pull is refreshing, not during React Query's background refetches.
export function usePullToRefresh(refetch: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  return { refreshing, onRefresh };
}
