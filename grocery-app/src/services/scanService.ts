import { File } from 'expo-file-system';

import type { ScanPhoto } from '../store/useScanStore';
import type {
  ApiScanResponse,
  ScanProblem,
  ScanResult,
} from '../types/scan';
import { ApiError, apiRequest } from './api';
import { getAuthToken } from './auth';

// Vision plus Shernice's parsing takes longer than a normal request.
const SCAN_TIMEOUT_MS = 30_000;

/** Sends the cropped photo to the backend and returns what OCR read from it. */
export async function scanPriceTag(
  photo: ScanPhoto,
  signal?: AbortSignal
): Promise<ScanResult> {

  const form = new FormData();
  // Expo's fetch (the app's fetch since SDK 52) can't send React Native's old
  // { uri, name, type } upload object; it fails with "Unsupported
  // FormDataPart implementation". An expo-file-system File works: Expo reads
  // the photo's bytes from it. The photo is always a JPEG (see scanImage.ts),
  // so the file's type is image/jpeg, which the backend requires.
  form.append('image', new File(photo.uri));

  const token = await getAuthToken();
  if (!token) throw new ApiError('Sign in to scan a price tag.', 401);
  const response = await apiRequest<ApiScanResponse>('/api/v1/ocr/scan', {
    method: 'POST',
    body: form,
    token,
    timeoutMs: SCAN_TIMEOUT_MS,
    signal,
  });
  return toScanResult(response);
}

/**
 * Cleans up the backend response so the screens get one consistent shape.
 * The backend's `status` decides everything; `priceConfidence` is ignored.
 */
export function toScanResult(api: ApiScanResponse): ScanResult {
  // Anything other than a clear "ok" is treated as low confidence, to be safe.
  const status = api.status === 'ok' ? 'ok' : 'low_confidence';
  return {
    status,
    reason: api.reason ?? null,
    itemName: clean(api.itemName),
    brand: clean(api.brand),
    unitSize: clean(api.unitSize),
    // Never prefill a price the backend wasn't sure about, even if one slips through.
    price: status === 'ok' ? parsePrice(api.price) : null,
  };
}

/** Decides which screen comes next: the review form, or which problem to show. */
export function problemForResult(result: ScanResult): ScanProblem | null {
  if (result.status === 'ok') return null;
  // "Couldn't read the price" says we got the item details, so it needs some.
  const readSomething = result.itemName || result.brand || result.unitSize;
  if (result.reason === 'read_failed' || !readSomething) return 'unreadable';
  return 'price';
}

/** Turns a failed request into the message the user should see. */
export function problemForError(error: unknown): ScanProblem {
  if (error instanceof ApiError) {
    if (error.status === 429) return 'limit';
    if (error.status === 401 || error.status === 403) return 'auth';
    if (error.status === 0) return 'network';
  }
  return 'server';
}

function parsePrice(value: number | string | null): number | null {
  if (value === null || value === undefined) return null;
  const number =
    typeof value === 'number' ? value : Number(value.replace(/[^0-9.]/g, ''));
  return Number.isFinite(number) && number > 0 ? number : null;
}

function clean(value: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}
