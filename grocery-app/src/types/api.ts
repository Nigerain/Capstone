// Shapes exactly as Ceren's FastAPI returns them (from the Swagger screenshots).
// Screens should never use these directly; mappers.ts converts them into types/price.ts.

import type { Category } from './price';

export interface ApiStore {
    id: string;
    storeName: string;
    storeLocation: string; // e.g. "New York, NY", a city, not coordinates
    latitude?: number | null;
    longitude?: number | null;
  }
  
  export interface ApiItem {
    id: string;
    itemName: string;
    brand: string | null;
    // Two size formats exist right now; the converter reads whichever is present.
    unitSize?: string | null; // Ceren's: "6 oz" (currently comes back null)
    unitAmount?: number | null; // Dixon's: 1
    unit?: string | null; //                "LB"
  }

  // GET /api/v1/items/search?q=... wraps the list in "results"
  export interface ApiItemSearchResponse {
    results: ApiItem[];
  }
  
  // One entry in GET price history
  export interface ApiPriceEntry {
    confidence: number;
    id: string;
    price: number;
    dateRecorded: string; // e.g. "2026-10-13"
    isPublic: boolean;
    item: ApiItem;
    store: ApiStore;
    isOwnSubmission?: boolean;
    confirmCount?: number;
    disputeCount?: number;
    myVote?: 'up' | 'down' | null;
  }
  
  // GET price history response
  export interface ApiPriceHistory {
    item_id: string; // note: snake_case, unlike the other fields
    prices: ApiPriceEntry[];
  }
  
  // The units the backend accepts (GroceryUnit in backend/dataconnect/schema/schema.gql)
  export type GroceryUnit =
    | 'LB' | 'OZ' | 'G' | 'KG' | 'ML' | 'L' | 'FL_OZ' | 'PT' | 'QT'
    | 'GAL' | 'EACH' | 'DOZEN' | 'SERVING' | 'PACK' | 'LOAF';

  // POST /api/v1/items request body (requires sign-in)
  export interface ApiCreateItem {
    itemName: string;
    brand?: string | null;
    unitAmount?: number | null; // e.g. 1.5
    unit?: GroceryUnit | null; //   "LB"
  }
  
  // POST /api/v1/prices request body as the backend has it today (requires sign-in).
  // The app can't send this yet: the item is free text, so there's no itemId.
  export interface ApiCreatePrice {
    itemId: string;
    storeId: string;
    price: number;
    isPublic: boolean;
  }

  // PROPOSED POST /api/v1/prices request body (to agree on with Ceren and Dixon).
  // Same as ApiCreatePrice, but with the item as typed instead of an itemId:
  // the backend fuzzy-matches it to an existing item, or creates one
  // (CreateItem), then saves the price (CreatePrice).
  export interface ApiSubmitPrice {
    item: {
      itemName: string;
      brand: string | null;
      // Size as two fields, like the backend's Item: 1.5 + "LB"
      unitAmount: number | null;
      unit: GroceryUnit | null;
      // Only used when this creates a NEW item; an existing item keeps its
      // category. Backend still needs to accept it (ItemCategory row).
      category: Category;
    };
    storeId: string;
    price: number;
    isPublic: boolean;
  }

  // POST /api/v1/prices response (PriceResponse in backend/app/schemas/price.py)
  export interface ApiSubmittedPrice {
    id: string;
    itemId: string;
    storeId: string;
    userId: string;
    price: number;
    dateRecorded: string; // e.g. "2026-11-23"
    isPublic: boolean;
  }

  // Simple confirmation responses, e.g. {"message": "Price submitted successfully"}
  export interface ApiMessage {
    message: string;
  }