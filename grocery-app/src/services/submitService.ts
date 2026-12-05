
import type {
  ApiSubmitPrice,
  ApiSubmittedPrice,
  GroceryUnit,
} from '../types/api';
import type { Category } from '../types/price';
import { ApiError, apiRequest } from './api';
import { getAuthToken } from './auth';
export type { GroceryUnit };

// Unit picker options, in the order shown. `label` is what the user sees,
// `value` is what goes to the backend.
export const GROCERY_UNITS: { value: GroceryUnit; label: string }[] = [
  { value: 'LB', label: 'lb' },
  { value: 'OZ', label: 'oz' },
  { value: 'FL_OZ', label: 'fl oz' },
  { value: 'EACH', label: 'each' },
  { value: 'PACK', label: 'pack' },
  { value: 'DOZEN', label: 'dozen' },
  { value: 'GAL', label: 'gal' },
  { value: 'QT', label: 'qt' },
  { value: 'PT', label: 'pt' },
  { value: 'L', label: 'L' },
  { value: 'ML', label: 'mL' },
  { value: 'KG', label: 'kg' },
  { value: 'G', label: 'g' },
  { value: 'LOAF', label: 'loaf' },
  { value: 'SERVING', label: 'serving' },
];

/** "LB" → "lb" */
export function unitLabel(unit: GroceryUnit | null | undefined): string {
  return GROCERY_UNITS.find((u) => u.value === unit)?.label ?? '';
}

// Ways a size can be written on a tag → backend unit
const UNIT_ALIASES: Record<string, GroceryUnit> = {
  lb: 'LB',
  lbs: 'LB',
  pound: 'LB',
  pounds: 'LB',
  oz: 'OZ',
  ounce: 'OZ',
  ounces: 'OZ',
  'fl oz': 'FL_OZ',
  floz: 'FL_OZ',
  fl_oz: 'FL_OZ',
  g: 'G',
  kg: 'KG',
  ml: 'ML',
  l: 'L',
  pt: 'PT',
  qt: 'QT',
  gal: 'GAL',
  gallon: 'GAL',
  gallons: 'GAL',
  each: 'EACH',
  ea: 'EACH',
  dozen: 'DOZEN',
  dz: 'DOZEN',
  serving: 'SERVING',
  pack: 'PACK',
  pk: 'PACK',
  ct: 'PACK',
  count: 'PACK',
  loaf: 'LOAF',
};

/**
 * OCR still reads size as one string ("1.5 lb"). Splits it into the two
 * form fields to prefill them; anything it can't read comes back null.
 */
export function splitScannedSize(value: string | null | undefined): {
  unitAmount: number | null;
  unit: GroceryUnit | null;
} {
  const match = (value ?? '')
    .trim()
    .toLowerCase()
    .match(/^(\d+(?:\.\d+)?)\s*([a-z_ ]+?)\.?$/);
  if (!match) return { unitAmount: null, unit: null };
  const amount = Number(match[1]);
  return {
    unitAmount: amount > 0 ? amount : null,
    unit: UNIT_ALIASES[match[2].trim()] ?? null,
  };
}

// What the price form hands over, already validated by the form.
export type SubmitPriceInput = {
  itemName: string;
  brand: string;
  unitAmount: number | null; // null when no size was given
  unit: GroceryUnit | null;
  category: Category;
  storeId: string;
  price: number;
  isPublic: boolean;
};

/** Posts one price to the backend. Throws ApiError on any failure. */
export async function submitPrice(
  input: SubmitPriceInput
): Promise<Pick<ApiSubmittedPrice, 'itemId' | 'storeId' | 'price' | 'isPublic'>> {
  const body = toRequestBody(input);

  const token = await getAuthToken();
  if (!token) throw new ApiError('Sign in is required to submit a price.', 401);

  // Search for an existing item
  const searchResult = await apiRequest<{
    results: {
      id: string;
      itemName: string;
      brand: string | null;
      unitAmount: number | null;
      unit: string | null;
    }[];
  }>(
    `/api/v1/items/search?q=${encodeURIComponent(body.item.itemName)}`,
    {
      method: 'GET',
      token,
    }
  );



  console.log('[SUBMIT] Search response: ', JSON.stringify(searchResult));

  // Normalize text
  const normalize = (value: string | null | undefined) =>
    (value ?? '').trim().toLowerCase();

  // find a matching item
  const existingItem = searchResult.results.find(
    (item) => normalize(item.itemName) === normalize(body.item.itemName) &&
      normalize(item.brand) === normalize(body.item.brand) &&
      (item.unitAmount ?? null) === (body.item.unitAmount ?? null) &&
      normalize(item.unit) === normalize(body.item.unit)
  );
  console.log('[SUBMIT] Existing item:', existingItem);

  let itemId: string;
  if (existingItem) {
    itemId = existingItem.id;
  } else {
    console.log('[SUBMIT] Creating new item');
    const createdItem = await apiRequest<{
      id: string
    }>(
      '/api/v1/items',
      {
        method: 'POST',
        body: {
          itemName: body.item.itemName,
          brand: body.item.brand,
          unitAmount: body.item.unitAmount,
          unit: body.item.unit,
        },
        token,
      }
    );
    if (!createdItem.id) {
      throw new Error('The server did not return an item ID.');
    }
    itemId = createdItem.id;
  }

  await apiRequest<{ message: string }>(
    `/api/v1/items/${encodeURIComponent(itemId)}/category`,
    {
      method: 'POST',
      body: {
        category: body.item.category,
      },
      token,
    }
  );

  // console.log('[SUBMIT] Submitting price: ', {
  //   itemId,
  //   storeId: body.storeId,
  //   price: body.price,
  //   isPublic: body.isPublic,
  // });
  // Submit the price using item and store ids
  await apiRequest<{ message: string }>(
    '/api/v1/prices',
    {
      method: 'POST',
      body: {
        itemId,
        storeId: body.storeId,
        price: body.price,
        isPublic: body.isPublic,
      },
      token,
    }
  );
  return {
    itemId,
    storeId: body.storeId,
    price: body.price,
    isPublic: body.isPublic,
  };
}

/** Cleans the form values into the request body the backend expects. */
export function toRequestBody(input: SubmitPriceInput): ApiSubmitPrice {
  return {
    item: {
      itemName: input.itemName.trim(),
      // Optional fields go out as null, not "", so the backend can tell
      // "not given" apart from a real value when it matches the item.
      brand: input.brand.trim() || null,
      unitAmount: input.unitAmount,
      unit: input.unit,
      category: input.category,
    },
    storeId: input.storeId,
    // Round to cents, so 1.999 typed by accident can't slip through.
    price: Math.round(input.price * 100) / 100,
    isPublic: input.isPublic,
  };
}

/** Turns a failed submit into a message for the form. Nothing was saved in any of these. */
export function submitErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) {
      return 'Your sign-in expired. Log in again, then submit.';
    }
    if (error.status === 422 || error.status === 400) {
      return 'The server didn’t accept these details. Check them and try again.';
    }
    if (error.status === 429) {
      return 'You’ve submitted a lot of prices today. Try again later.';
    }
    if (error.status === 0) {
      return 'Couldn’t reach the server. Check your connection and try again.';
    }
  }
  return 'Something went wrong on our end, so your price wasn’t saved. Try again.';
}

/** True when the fix is logging in again, so the form can offer a Log in button. */
export const isAuthError = (error: unknown) =>
  error instanceof ApiError && (error.status === 401 || error.status === 403);
