import {
  Apple,
  Bean,
  Beef,
  CakeSlice,
  Carrot,
  Cheese,
  Cherry,
  Citrus,
  Croissant,
  Donut,
  Drumstick,
  Egg,
  Fish,
  Ham,
  IceCreamCone,
  LeafyGreen,
  Milk,
  Pizza,
  Popcorn,
  Salad,
  Sandwich,
  Snowflake,
  Soup,
  Vegan,
  Wheat,
  type LucideIcon,
} from 'lucide-react-native';

import type { Category } from '../types/price';
import { findSubcategory, guessCategory } from './categories';

// Item pictures, from the Figma "Item picture system" board.
//
// Nobody uploads product photos yet, so every item gets a line icon on a
// soft tint of its category's color. The picture is picked from the item
// name, in this order:
//   1. a real photo (item.imageUri), once photos exist
//   2. the icon for its subcategory ("Large White Eggs" → Eggs → egg)
//   3. the icon for its category ("Kefir" → Dairy → milk carton)
//   4. a plain shopping bag, when the name matches no category

export type CategoryVisual = {
  tint: string; // soft background
  color: string; // icon stroke, a darker shade of the same hue
  Icon: LucideIcon; // fallback icon for the whole category
};

export const CATEGORY_VISUALS: Record<Category, CategoryVisual> = {
  Dairy: { tint: '#EAF2FB', color: '#3D6A99', Icon: Milk },
  Meat: { tint: '#FBE9E7', color: '#A8483B', Icon: Beef },
  Produce: { tint: '#E8F4E1', color: '#4E7F35', Icon: Apple },
  Pantry: { tint: '#FBF1E1', color: '#9A6A22', Icon: Wheat },
  'Frozen Foods': { tint: '#E3F3F8', color: '#2F7A8F', Icon: Snowflake },
  'Bread & Bakery': { tint: '#F7EBDD', color: '#94602F', Icon: Croissant },
};

// Subcategory name (from categories.ts) → its own icon. Subcategories left
// out here use their category's icon, so adding one is optional.
const SUBCATEGORY_ICONS: Record<string, LucideIcon> = {
  // Dairy
  Milk: Milk,
  'Plant-Based Milk': Milk,
  'Cream & Creamers': Milk,
  Eggs: Egg,
  Cheese: Cheese,
  'Cottage & Soft Cheese': Cheese,
  // Meat
  Chicken: Drumstick,
  Turkey: Drumstick,
  Beef: Beef,
  'Lamb & Veal': Beef,
  Pork: Ham,
  'Deli Meat': Ham,
  'Fish & Seafood': Fish,
  'Plant-Based Protein': Vegan,
  // Produce
  'Fresh Fruit': Apple,
  'Fresh Vegetables': Carrot,
  Berries: Cherry,
  Citrus: Citrus,
  'Salads & Greens': Salad,
  'Fresh Herbs': LeafyGreen,
  // Pantry
  'Rice & Grains': Wheat,
  'Canned Goods': Soup,
  Beans: Bean,
  'Snacks & Chips': Popcorn,
  // Frozen Foods
  Pizza: Pizza,
  'Frozen Vegetables': Carrot,
  'Frozen Fruit': Cherry,
  'Ice Cream': IceCreamCone,
  'Frozen Meat & Seafood': Fish,
  'Appetizers & Snacks': Popcorn,
  'Plant-Based Frozen': Vegan,
  // Bread & Bakery
  'Sandwich Bread': Sandwich,
  'Artisan Bread': Wheat,
  'Muffins & Pastries': Croissant,
  'Donuts & Cookies': Donut,
  'Cakes & Pies': CakeSlice,
};

export type ItemVisual = { tint: string; color: string; Icon: LucideIcon };

/**
 * The icon and colors for an item, from its name. Uses the item's category
 * when the backend sends one, otherwise guesses it from the name.
 * Null when the name matches no category (show the shopping bag).
 */
export function itemVisual(name: string, category?: Category | null): ItemVisual | null {
  const cat = category ?? guessCategory(name);
  if (!cat) return null;
  const { tint, color, Icon } = CATEGORY_VISUALS[cat];
  const sub = findSubcategory(cat, name);
  return { tint, color, Icon: (sub && SUBCATEGORY_ICONS[sub]) || Icon };
}
