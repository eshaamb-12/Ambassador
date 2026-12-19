const SPEC_MODEL_KEY_PATTERNS = [
  'model',
  'sku',
  'product model',
  'model / sku',
  'model no',
  'model number',
];

/** Storefront model code from `productModel` field or matching specification rows. */
export function resolveProductModelCode(
  productModel?: string | null,
  specifications?: Record<string, string> | null,
): string {
  const direct = typeof productModel === 'string' ? productModel.trim() : '';
  if (direct) return direct;

  if (!specifications || typeof specifications !== 'object') return '';

  for (const [key, raw] of Object.entries(specifications)) {
    const label = key.trim();
    const value = typeof raw === 'string' ? raw.trim() : '';
    if (!label || !value) continue;
    const lower = label.toLowerCase();
    if (SPEC_MODEL_KEY_PATTERNS.some((p) => lower === p || lower.includes(p))) {
      return value;
    }
  }

  return '';
}

/** Persist searchable `productModel` from direct input or specification rows. */
export function normalizeStoredProductModel(
  productModel: string | undefined | null,
  specifications?: Record<string, string> | null,
): string {
  const direct = typeof productModel === 'string' ? productModel.trim() : '';
  if (direct) return direct;
  return resolveProductModelCode('', specifications);
}

const SPEC_MODEL_SEARCH_KEYS = [
  'Model',
  'model',
  'SKU',
  'sku',
  'Product Model',
  'Model / SKU',
  'Model No',
  'Model Number',
];

/** Extra Mongo $or clauses so header search matches model codes stored only in specifications. */
export function specificationModelSearchClauses(regex: {
  $regex: string;
  $options: 'i';
}): Record<string, unknown>[] {
  return SPEC_MODEL_SEARCH_KEYS.map((key) => ({ [`specifications.${key}`]: regex }));
}