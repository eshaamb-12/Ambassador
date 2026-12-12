import mongoose from 'mongoose';
import Product from '@/backend/models/Product.model';
import Category from '@/backend/models/Category.model';
import Review from '@/backend/models/Review.model';
import { getProductTypeFilter } from '@/backend/lib/adminProductSearch';

const ADMIN_LIST_PROJECTION = {
  name: 1,
  slug: 1,
  price: 1,
  originalPrice: 1,
  stock: 1,
  status: 1,
  brands: 1,
  features: 1,
  isUsed: 1,
  categories: 1,
  images: { $slice: 1 },
  createdAt: 1,
};

export type CategoryOrderListItem = {
  _id: string;
  name: string;
  slug: string;
  status: 'active' | 'inactive';
  stock: number;
};

function productTypeClause(productType: string): Record<string, unknown> | null {
  return getProductTypeFilter(productType === 'used' ? 'used' : productType === 'main' ? 'main' : 'all');
}

export function matchesCatalogProductType(productType: string, isUsed?: boolean): boolean {
  if (productType === 'used') return isUsed === true;
  if (productType === 'main') return isUsed !== true;
  return true;
}

/** Ordered listing for admin drag UI (catalog-scoped products, merged with saved order). */
export async function listCategoryProductsForOrdering(
  categoryId: string,
  productType: string,
): Promise<{ categoryTitle: string; products: CategoryOrderListItem[]; orderedIds: string[] }> {
  if (!mongoose.Types.ObjectId.isValid(categoryId)) {
    throw new Error('Invalid category id.');
  }

  const category = await Category.findById(categoryId).select('title productOrder').lean();
  if (!category) throw new Error('Category not found.');

  const catOid = new mongoose.Types.ObjectId(categoryId);
  const filter: Record<string, unknown> = { categories: catOid };
  const typeFilter = productTypeClause(productType);
  if (typeFilter) Object.assign(filter, typeFilter);

  const products = await Product.find(filter)
    .select('name slug status stock isUsed createdAt')
    .sort({ createdAt: -1 })
    .lean();

  const allInCategory = await Product.find({ categories: catOid }).select('_id isUsed createdAt').lean();
  const allIdSet = new Set(allInCategory.map((p) => String(p._id)));

  const savedOrder = Array.isArray((category as { productOrder?: unknown }).productOrder)
    ? ((category as { productOrder: mongoose.Types.ObjectId[] }).productOrder ?? []).map((id) => String(id))
    : [];

  const fullOrder = mergeCategoryProductOrder(savedOrder, allIdSet, allInCategory);
  const catalogIds = new Set(products.map((p) => String(p._id)));

  const orderedIds = fullOrder.filter((id) => catalogIds.has(id));
  for (const p of products) {
    const id = String(p._id);
    if (!orderedIds.includes(id)) orderedIds.push(id);
  }

  const byId = new Map(
    products.map((p) => [
      String(p._id),
      {
        _id: String(p._id),
        name: p.name,
        slug: p.slug ?? '',
        status: p.status as 'active' | 'inactive',
        stock: Number(p.stock) || 0,
      } satisfies CategoryOrderListItem,
    ]),
  );

  const orderedProducts = orderedIds
    .map((id) => byId.get(id))
    .filter((p): p is CategoryOrderListItem => Boolean(p));

  return {
    categoryTitle: category.title,
    products: orderedProducts,
    orderedIds,
  };
}

/** Full admin table rows in category order (for drag-and-drop in product management). */
export async function listCategoryProductsForAdminOrdering(
  categoryId: string,
  productType: string,
): Promise<{ categoryTitle: string; products: Record<string, unknown>[] }> {
  const { categoryTitle, orderedIds } = await listCategoryProductsForOrdering(categoryId, productType);
  if (!orderedIds.length) {
    return { categoryTitle, products: [] };
  }

  const objectIds = orderedIds.map((id) => new mongoose.Types.ObjectId(id));
  const found = await Product.find({ _id: { $in: objectIds } }, ADMIN_LIST_PROJECTION)
    .populate('categories', 'title')
    .lean();

  const byId = new Map(found.map((p) => [String(p._id), p]));
  const ordered = orderedIds.map((id) => byId.get(id)).filter((p): p is NonNullable<typeof p> => Boolean(p));

  const ratings = await Review.aggregate([
    { $match: { status: 'approved', productId: { $in: objectIds } } },
    { $group: { _id: '$productId', avgRating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } },
  ]);
  const ratingMap: Record<string, { avgRating: number; reviewCount: number }> = {};
  for (const r of ratings) {
    ratingMap[String(r._id)] = { avgRating: r.avgRating, reviewCount: r.reviewCount };
  }

  const products = ordered.map((p) => ({
    ...p,
    _id: String(p._id),
    avgRating: +(ratingMap[String(p._id)]?.avgRating ?? 0).toFixed(1),
    reviewCount: ratingMap[String(p._id)]?.reviewCount ?? 0,
  }));

  return { categoryTitle, products };
}

type ProductCreatedRow = { _id: mongoose.Types.ObjectId; createdAt?: Date };

export function mergeCategoryProductOrder(
  savedOrder: string[],
  allProductIds: Set<string>,
  productsForCreatedAt: ProductCreatedRow[],
): string[] {
  const byId = new Map(productsForCreatedAt.map((p) => [String(p._id), p]));
  const result: string[] = [];
  const seen = new Set<string>();

  for (const raw of savedOrder) {
    const id = String(raw).trim();
    if (!id || !allProductIds.has(id) || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }

  const rest = [...allProductIds]
    .filter((id) => !seen.has(id))
    .sort((a, b) => {
      const ca = byId.get(a)?.createdAt?.getTime() ?? 0;
      const cb = byId.get(b)?.createdAt?.getTime() ?? 0;
      return cb - ca;
    });

  return [...result, ...rest];
}

/** Save order for one catalog slice without disturbing other products' relative positions. */
export async function saveCategoryProductOrder(
  categoryId: string,
  orderedProductIds: string[],
  productType: string,
): Promise<string[]> {
  if (!mongoose.Types.ObjectId.isValid(categoryId)) {
    throw new Error('Invalid category id.');
  }

  const category = await Category.findById(categoryId).select('productOrder').lean();
  if (!category) throw new Error('Category not found.');

  const catOid = new mongoose.Types.ObjectId(categoryId);
  const allInCategory = await Product.find({ categories: catOid }).select('_id isUsed createdAt').lean();
  const allIdSet = new Set(allInCategory.map((p) => String(p._id)));

  const subsetFilter = (id: string) => {
    const row = allInCategory.find((p) => String(p._id) === id);
    return row ? matchesCatalogProductType(productType, row.isUsed === true) : false;
  };

  const requested = orderedProductIds.map((id) => String(id).trim()).filter(Boolean);
  const uniqueRequested = new Set(requested);
  if (uniqueRequested.size !== requested.length) {
    throw new Error('Duplicate product ids in order list.');
  }

  for (const id of requested) {
    if (!allIdSet.has(id)) throw new Error('One or more products are not in this category.');
    if (!subsetFilter(id)) throw new Error('One or more products are not in this catalog.');
  }

  const savedOrder = Array.isArray((category as { productOrder?: unknown }).productOrder)
    ? ((category as { productOrder: mongoose.Types.ObjectId[] }).productOrder ?? []).map((id) => String(id))
    : [];

  const fullOrder = mergeCategoryProductOrder(savedOrder, allIdSet, allInCategory);
  const subsetInFull = fullOrder.filter(subsetFilter);

  for (const id of subsetInFull) {
    if (!uniqueRequested.has(id)) requested.push(id);
  }

  let subsetIdx = 0;
  const nextOrder = fullOrder.map((id) => {
    if (!subsetFilter(id)) return id;
    const next = requested[subsetIdx++];
    return next ?? id;
  });

  await Category.updateOne(
    { _id: categoryId },
    { $set: { productOrder: nextOrder.map((id) => new mongoose.Types.ObjectId(id)) } },
  );

  return nextOrder;
}