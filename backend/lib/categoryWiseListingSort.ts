import { unstable_cache } from 'next/cache';
import mongoose from 'mongoose';
import Category from '@/backend/models/Category.model';
import Product from '@/backend/models/Product.model';
import { MAIN_CATALOG_FILTER, USED_EQUIPMENT_FILTER } from '@/backend/lib/productTypeFilters';
import { sortStorefrontCategories } from '@/lib/storefrontCategories';

export type CategoryWiseSortCategory = {
  _id: mongoose.Types.ObjectId;
  productOrder: mongoose.Types.ObjectId[];
};

/** Active storefront categories in display order (with manual product order). */
export async function loadCategoriesForListingSort(): Promise<CategoryWiseSortCategory[]> {
  const cats = await Category.find({
    $nor: [{ status: { $regex: /^inactive$/i } }],
  })
    .select('_id sortOrder title productOrder')
    .lean();

  const sorted = sortStorefrontCategories(
    cats.map((c) => ({
      _id: c._id as mongoose.Types.ObjectId,
      sortOrder: typeof c.sortOrder === 'number' ? c.sortOrder : 0,
      title: c.title,
      productOrder: Array.isArray(c.productOrder)
        ? c.productOrder.map((id) => new mongoose.Types.ObjectId(String(id)))
        : [],
    })),
  );

  return sorted.map((c) => ({
    _id: c._id,
    productOrder: c.productOrder,
  }));
}

/** Cached category order — avoids re-reading all categories on every listing request. */
export function loadCategoriesForListingSortCached(): Promise<CategoryWiseSortCategory[]> {
  return unstable_cache(loadCategoriesForListingSort, ['storefront-category-listing-sort'], {
    revalidate: 300,
    tags: ['storefront-categories'],
  })();
}

const NO_CATEGORY_RANK = 999_999;
const NO_PRODUCT_SLOT = 2_147_483_646;

export type ProductCategorySortRow = {
  _id: mongoose.Types.ObjectId;
  categories?: mongoose.Types.ObjectId[];
  createdAt?: Date;
};

/** Sort product ids: category order → admin product order → newest. */
export function sortProductRowsByCategoryListing(
  products: ProductCategorySortRow[],
  categories: CategoryWiseSortCategory[],
): mongoose.Types.ObjectId[] {
  if (!products.length) return [];
  if (!categories.length) {
    return [...products]
      .sort((a, b) => {
        const at = a.createdAt?.getTime() ?? 0;
        const bt = b.createdAt?.getTime() ?? 0;
        if (bt !== at) return bt - at;
        return String(a._id).localeCompare(String(b._id));
      })
      .map((p) => p._id);
  }

  const categoryRank = new Map<string, number>();
  const productSlotInCategory = new Map<string, number>();

  categories.forEach((cat, catIdx) => {
    categoryRank.set(String(cat._id), catIdx);
    cat.productOrder.forEach((pid, slot) => {
      productSlotInCategory.set(`${String(cat._id)}:${String(pid)}`, slot);
    });
  });

  const rankFor = (row: ProductCategorySortRow) => {
    let bestRank = NO_CATEGORY_RANK;
    let primaryCatId = '';
    for (const cid of row.categories ?? []) {
      const key = String(cid);
      const r = categoryRank.get(key);
      if (r !== undefined && r < bestRank) {
        bestRank = r;
        primaryCatId = key;
      }
    }
    const slotKey = primaryCatId ? `${primaryCatId}:${String(row._id)}` : '';
    const slot = slotKey ? (productSlotInCategory.get(slotKey) ?? NO_PRODUCT_SLOT) : NO_PRODUCT_SLOT;
    const created = row.createdAt?.getTime() ?? 0;
    return { catRank: bestRank, slot, created, id: String(row._id) };
  };

  return [...products]
    .sort((a, b) => {
      const ka = rankFor(a);
      const kb = rankFor(b);
      if (ka.catRank !== kb.catRank) return ka.catRank - kb.catRank;
      if (ka.slot !== kb.slot) return ka.slot - kb.slot;
      if (kb.created !== ka.created) return kb.created - ka.created;
      return ka.id.localeCompare(kb.id);
    })
    .map((p) => p._id);
}

/** Full main/used catalog ids in category display order (rebuilt when products or categories change). */
async function buildMainCatalogIdsByCategoryOrder(usedOnly: boolean): Promise<string[]> {
  const filter: Record<string, unknown> = {
    status: 'active',
    ...(usedOnly ? USED_EQUIPMENT_FILTER : MAIN_CATALOG_FILTER),
  };
  const categories = await loadCategoriesForListingSortCached();
  const sortRows = await Product.find(filter).select('_id categories createdAt').lean();
  return sortProductRowsByCategoryListing(
    sortRows as ProductCategorySortRow[],
    categories,
  ).map((id) => String(id));
}

export function getMainCatalogIdsByCategoryOrderCached(usedOnly: boolean): Promise<string[]> {
  return unstable_cache(
    () => buildMainCatalogIdsByCategoryOrder(usedOnly),
    ['storefront-category-sorted-ids', usedOnly ? 'used' : 'main'],
    { revalidate: 120, tags: ['storefront-products', 'storefront-categories'] },
  )();
}

/** One cached id list + pagination slice (no duplicate work for count vs page). */
export async function resolveCategoryWisePageIds(input: {
  filter: Record<string, unknown>;
  usedOnly: boolean;
  skip: number;
  limit: number;
  useCatalogCache: boolean;
}): Promise<{ total: number; pageIdStrings: string[] }> {
  let orderedIdStrings: string[];
  if (input.useCatalogCache) {
    orderedIdStrings = await getMainCatalogIdsByCategoryOrderCached(input.usedOnly);
  } else {
    const categories = await loadCategoriesForListingSortCached();
    const sortRows = await Product.find(input.filter).select('_id categories createdAt').lean();
    orderedIdStrings = sortProductRowsByCategoryListing(
      sortRows as ProductCategorySortRow[],
      categories,
    ).map((id) => String(id));
  }
  const pageIdStrings = orderedIdStrings.slice(input.skip, input.skip + input.limit);
  return { total: orderedIdStrings.length, pageIdStrings };
}