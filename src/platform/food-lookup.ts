// Packaged foods from Open Food Facts, a free public database. Only the barcode or the search words are sent.
import type { Food } from '@/domain/diary';
import { scale } from '@/domain/foods';

export type FoundFood = Omit<Food, 'id' | 'parts'>;

const FIELDS = 'code,product_name,brands,serving_size,serving_quantity,nutriments';
const HEADERS = { 'User-Agent': 'WorkoutApp/1.0' };

type Product = {
  code?: string;
  product_name?: string;
  brands?: string | string[];
  serving_size?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
};

export function toFood(p: Product): FoundFood | null {
  const n = p.nutriments ?? {};
  const per100 = (key: string) => Number(n[`${key}_100g`] ?? NaN);
  const kcal = per100('energy-kcal') || per100('energy') / 4.184;
  if (!p.product_name?.trim() || !Number.isFinite(kcal)) return null;
  const grams = Number(p.serving_quantity) > 0 ? Number(p.serving_quantity) : 100;
  const brand = Array.isArray(p.brands) ? p.brands[0] : p.brands?.split(',')[0];
  return {
    name: p.product_name.trim(),
    brand: brand?.trim() ?? '',
    barcode: p.code ?? null,
    serving: Number(p.serving_quantity) > 0 ? p.serving_size?.trim() || `${grams} g` : '100 g',
    grams,
    ...scale(
      { kcal, protein: per100('proteins') || 0, carbs: per100('carbohydrates') || 0, fat: per100('fat') || 0 },
      grams / 100,
    ),
  };
}

async function read(url: string): Promise<unknown> {
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(12_000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Food search answered ${response.status}`);
  return response.json();
}

/** Null when the product is unknown. Throws without a connection. */
export async function foodByBarcode(code: string): Promise<FoundFood | null> {
  const data = (await read(
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`,
  )) as { product?: Product } | null;
  return data?.product ? toFood({ ...data.product, code }) : null;
}

export async function searchPackaged(words: string): Promise<FoundFood[]> {
  const data = (await read(
    `https://search.openfoodfacts.org/search?q=${encodeURIComponent(words)}&page_size=20&fields=${FIELDS}`,
  )) as { hits?: Product[] } | null;
  return (data?.hits ?? []).flatMap((p) => toFood(p) ?? []);
}
