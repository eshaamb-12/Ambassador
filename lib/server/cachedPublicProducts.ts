import { unstable_cache } from 'next/cache';
import connectDB from '@/backend/config/db';
import {
  queryPublicProducts,
  type PublicProductsQuery,
  type PublicProductsQueryResult,
} from '@/backend/lib/queryPublicProducts';

function listingCacheKey(query: PublicProductsQuery): string {
  const normalized: PublicProductsQuery = { ...query };
  const categoryWiseAllCatalog =
    !normalized.categoryTitle?.trim() &&
    !normalized.search?.trim() &&
    normalized.sortBy !== 'price_asc' &&
    normalized.sortBy !== 'price_desc' &&
    normalized.sortBy !== 'name_asc' &&
    normalized.sortBy !== 'name_desc';
  if (categoryWiseAllCatalog) {
    delete normalized.seed;
  }
  return JSON.stringify(normalized);
}

/** Cached storefront listing (invalidated on admin product changes). */
export async function getPublicProductsCached(
  query: PublicProductsQuery,
): Promise<PublicProductsQueryResult> {
  await connectDB();
  const key = listingCacheKey(query);
  return unstable_cache(async () => queryPublicProducts(query), ['storefront-products', key], {
    revalidate: 120,
    tags: ['storefront-products'],
  })();
}