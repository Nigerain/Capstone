import { ApiError, apiGet } from './api';
import { getAuthToken } from './auth';
import { useAuthStore } from '../store/useAuthStore';

export type MyStats = { trustScore: number };
export async function getMyStats(): Promise<MyStats> {
  const uid = useAuthStore.getState().user?.uid;
  const token = await getAuthToken();
  if (!uid || !token) throw new ApiError('Sign in to see your trust score.', 401);
  const result = await apiGet<MyStats>(`/api/v1/users/${encodeURIComponent(uid)}/stats`, token);
  if (!Number.isFinite(result.trustScore) || result.trustScore < 0 || result.trustScore > 1) {
    throw new ApiError('Unable to load your trust score.', 502);
  }
  return result;
}
