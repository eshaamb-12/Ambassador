import mongoose from 'mongoose';
import Product from '@/backend/models/Product.model';
import Category from '@/backend/models/Category.model';
import Review from '@/backend/models/Review.model';
import { resolveProductImages } from '@/utils/productMedia.util';
import { sortPopulatedCategories } from '@/lib/storefrontCategories';
import { MAIN_CATALOG_FILTER, USED_EQUIPMENT_FILTER } from '@/backend/lib/productTypeFilters';
import { resolveCategoryWisePageIds } from '@/backend/lib/categoryWiseListingSort';
import { resolveProductModelCode } from '@/lib/productModel.util';
import {
  buildPublicProductTextSearchFilter,
  categoryTitleSearchRegex,
} from '@/lib/publicProductSearch.util';
import { PUBLIC_PRODUCTS_PAGE_LIMIT } from '@/lib/productListing.constants';
import type { PublicListingProduct } from '@/lib/productListing.types';

export { PUBLIC_PRODUCTS_PAGE_LIMIT } from '@/lib/productListing.constants';
export type { PublicListingProduct } from '@/lib/productListing.types';

export type PublicProductsQuery = {
  search?: string;
  categoryTitle?: string;
  page?: number;
  limit?: number;
  minPrice?: number;
  maxPrice?: number;
  brandsRaw?: string;
  featsRaw?: string;
  onSale?: boolean;
  sortBy?: string;
  excludeId?: string;
  usedOnly?: boolean;
  seed?: number;
};

export type PublicProductsQueryResult = {
  data: PublicListingProduct[];
  total: number;
  page: number;
  totalPages: number;
};

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const LISTING_PROJECTION = {
  name: 1,
  productModel: 1,
  slug: 1,
  price: 1,
  originalPrice: 1,
  stock: 1,
  status: 1,
  brands: 1,
  features: 1,
  categories: 1,
  images: 1,
  imagePublicIds: 1,
  createdAt: 1,
  about: 1,
  specifications: 1,
};

const AGG_CATEGORY_LOOKUP = [
  {
    $lookup: {
      from: 'categories',
      localField: 'categories',
      foreignField: '_id',
      as: 'categoryDocs',
    },
  },
  {
    $project: {
      ...LISTING_PROJECTION,
      categories: {
        $map: {
          input: '$categoryDocs',
          as: 'c',
          in: {
            title: '$$c.title',
            slug: '$$c.slug',
            sortOrder: { $ifNull: ['$$c.sortOrder', 0] },
          },
        },
      },
    },
  },
] as const;

function enrichListingProduct(p: Record<string, unknown> & { _id: unknown }) {
  const resolved = resolveProductImages({
    images: p.images,
    imagePublicIds: p.imagePublicIds,
  });
  const specs =
    p.specifications && typeof p.specifications === 'object'
      ? (p.specifications as Record<string, string>)
      : {};
  const productModel = resolveProductModelCode(
    typeof p.productModel === 'string' ? p.productModel : '',
    specs,
  );

  return {
    ...p,
    _id: String(p._id),
    ...(productModel ? { productModel } : {}),
    images: resolved.length ? [resolved[0]] : [],
    categories: sortPopulatedCategories(
      Array.isArray(p.categories) ? (p.categories as { sortOrder?: number; title?: string }[]) : [],
    ),
    specifications: {},
    features: Array.isArray(p.features) ? p.features : [],
    brands: Array.isArray(p.brands) ? p.brands.filter((x): x is string => typeof x === 'string') : [],
  };
}

async function loadRatingMap(productIds: mongoose.Types.ObjectId[]) {
  const ratingMap: Record<string, { avgRating: number; reviewCount: number }> = {};
  if (productIds.length === 0) return ratingMap;

  const ratings = await Review.aggregate([
    { $match: { status: 'approved', productId: { $in: productIds } } },
    { $group: { _id: '$productId', avgRating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } },
  ]);

  for (const r of ratings) {
    ratingMap[String(r._id)] = { avgRating: r.avgRating, reviewCount: r.reviewCount };
  }
  return ratingMap;
}

async function loadListingProductsByIds(
  pageIds: mongoose.Types.ObjectId[],
): Promise<Record<string, unknown>[]> {
  if (!pageIds.length) return [];
  const docs = await Product.find({ _id: { $in: pageIds } }, LISTING_PROJECTION)
    .populate('categories', 'title slug sortOrder')
    .lean();
  const orderIndex = new Map(pageIds.map((id, i) => [String(id), i]));
  docs.sort(
    (a, b) => (orderIndex.get(String(a._id)) ?? 0) - (orderIndex.get(String(b._id)) ?? 0),
  );
  return docs as unknown as Record<string, unknown>[];
}

function attachRatings(
  products: Record<string, unknown>[],
  ratingMap: Record<string, { avgRating: number; reviewCount: number }>,
) {
  return products.map((p) => {
    const id = String(p._id);
    const r = ratingMap[id];
    return {
      ...enrichListingProduct({ ...p, _id: id }),
      avgRating: r ? +Number(r.avgRating).toFixed(1) : 0,
      reviewCount: r?.reviewCount ?? 0,
    };
  }) as PublicListingProduct[];
}

/** Shared product listing query for API routes and SSR. */
export async function queryPublicProducts(input: PublicProductsQuery): Promise<PublicProductsQueryResult> {
  const search = (input.search ?? '').trim();
  const categoryTitle = (input.categoryTitle ?? '').trim();
  const page = Math.max(1, input.page ?? 1);
  const limit = Math.min(50, input.limit ?? PUBLIC_PRODUCTS_PAGE_LIMIT);
  const skip = (page - 1) * limit;

  const minPrice = input.minPrice ?? 0;
  const maxPrice = input.maxPrice ?? 0;
  const brandsRaw = (input.brandsRaw ?? '').trim();
  const featsRaw = (input.featsRaw ?? '').trim();
  const onSale = input.onSale ?? false;
  const sortBy = input.sortBy ?? 'newest';
  const excludeId = (input.excludeId ?? '').trim();
  const usedOnly = input.usedOnly ?? false;

  const filter: Record<string, unknown> = {
    status: 'active',
    ...(usedOnly ? USED_EQUIPMENT_FILTER : MAIN_CATALOG_FILTER),
  };

  if (excludeId && mongoose.Types.ObjectId.isValid(excludeId)) {
    filter._id = { $ne: excludeId };
  }

  if (search) {
    const textFilter = buildPublicProductTextSearchFilter(search);
    const categoryRegex = categoryTitleSearchRegex(search);

    const matchingCats =
      categoryRegex &&
      (await Category.find({
        title: categoryRegex,
        $nor: [{ status: { $regex: /^inactive$/i } }],
      })
        .select('_id')
        .lean());

    if (textFilter && matchingCats && matchingCats.length > 0) {
      filter.$or = [
        textFilter,
        { categories: { $in: matchingCats.map((c) => c._id) } },
      ];
    } else if (textFilter) {
      Object.assign(filter, textFilter);
    } else if (matchingCats && matchingCats.length > 0) {
      filter.categories = { $in: matchingCats.map((c) => c._id) };
    }
  }

  let categoryProductOrder: mongoose.Types.ObjectId[] | null = null;
  if (!search && categoryTitle) {
    const cats = await Category.find({
      title: new RegExp(`^${escapeRegex(categoryTitle)}$`, 'i'),
      $nor: [{ status: { $regex: /^inactive$/i } }],
    })
      .select('_id productOrder')
      .lean();

    if (!cats.length) {
      return { data: [], total: 0, page, totalPages: 0 };
    }
    filter.categories = { $in: cats.map((c) => c._id) };

    if (cats.length === 1) {
      const raw = (cats[0] as { productOrder?: unknown }).productOrder;
      if (Array.isArray(raw) && raw.length > 0) {
        categoryProductOrder = raw.map((id) => new mongoose.Types.ObjectId(String(id)));
      }
    }
  }

  if (minPrice > 0 || maxPrice > 0) {
    const priceField: Record<string, number> = {};
    if (minPrice > 0) priceField.$gte = minPrice;
    if (maxPrice > 0) priceField.$lte = maxPrice;
    filter.originalPrice = priceField;
  }

  if (brandsRaw) {
    filter.brands = { $in: brandsRaw.split(',').map((b) => b.trim()).filter(Boolean) };
  }

  if (featsRaw) {
    filter.features = { $all: featsRaw.split(',').map((f) => f.trim()).filter(Boolean) };
  }

  if (onSale) {
    filter.$or = [
      { features: 'on_sale' },
      {
        price: { $exists: true, $gt: 0 },
        $expr: { $lt: ['$price', '$originalPrice'] },
      },
    ];
  }

  const sortMap: Record<string, Record<string, 1 | -1>> = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    price_asc: { originalPrice: 1 },
    price_desc: { originalPrice: -1 },
    name_asc: { name: 1 },
    name_desc: { name: -1 },
  };
  const sortOrder = sortMap[sortBy] ?? sortMap.newest;
  const usePriceSort = sortBy === 'price_asc' || sortBy === 'price_desc';
  const useNameCollation = sortBy === 'name_asc' || sortBy === 'name_desc';

  const listingExtraFilters =
    minPrice > 0 ||
    maxPrice > 0 ||
    Boolean(brandsRaw) ||
    Boolean(featsRaw) ||
    onSale ||
    Boolean(excludeId);

  /** All-catalog views stay in global category order (not price/name sorts). */
  const useCategoryWiseAllListing =
    !categoryTitle && !search && !usePriceSort && !useNameCollation;
  const useCategoryCatalogCache = useCategoryWiseAllListing && !listingExtraFilters;

  let productsResult: Record<string, unknown>[];
  let total: number;

  if (categoryProductOrder && sortBy === 'random') {
    const orderIds = categoryProductOrder;
    const aggregated = await Product.aggregate([
      { $match: filter },
      {
        $addFields: {
          _categorySort: {
            $let: {
              vars: { idx: { $indexOfArray: [orderIds, '$_id'] } },
              in: {
                $cond: [{ $gte: ['$$idx', 0] }, '$$idx', orderIds.length + 1],
              },
            },
          },
        },
      },
      { $sort: { _categorySort: 1, createdAt: -1 } },
      { $skip: skip },
      { $limit: limit },
      ...AGG_CATEGORY_LOOKUP,
    ]);
    productsResult = aggregated;
    total = await Product.countDocuments(filter);
  } else if (useCategoryWiseAllListing) {
    const { total: categoryTotal, pageIdStrings } = await resolveCategoryWisePageIds({
      filter,
      usedOnly,
      skip,
      limit,
      useCatalogCache: useCategoryCatalogCache,
    });
    total = categoryTotal;
    const pageIds = pageIdStrings.map((id) => new mongoose.Types.ObjectId(id));
    productsResult = await loadListingProductsByIds(pageIds);
  } else if (sortBy === 'random') {
    const seed = Number.isFinite(input.seed) ? Number(input.seed) : 1;

    const [aggregated, count] = await Promise.all([
      Product.aggregate([
        { $match: filter },
        {
          $addFields: {
            sortRand: {
              $mod: [
                {
                  $add: [
                    {
                      $convert: {
                        input: { $substrCP: [{ $toString: '$_id' }, 18, 6] },
                        to: 'int',
                        onError: 0,
                      },
                    },
                    seed,
                  ],
                },
                2147483647,
              ],
            },
          },
        },
        { $sort: { sortRand: 1, _id: 1 } },
        { $skip: skip },
        { $limit: limit },
        ...AGG_CATEGORY_LOOKUP,
      ]),
      Product.countDocuments(filter),
    ]);
    productsResult = aggregated;
    total = count;
  } else if (usePriceSort) {
    const [aggregated, count] = await Promise.all([
      Product.aggregate([
        { $match: filter },
        {
          $addFields: {
            sortPrice: {
              $cond: [{ $gt: [{ $ifNull: ['$price', 0] }, 0] }, '$price', '$originalPrice'],
            },
          },
        },
        { $sort: { sortPrice: sortBy === 'price_desc' ? -1 : 1, createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },
        ...AGG_CATEGORY_LOOKUP,
      ]),
      Product.countDocuments(filter),
    ]);
    productsResult = aggregated;
    total = count;
  } else {
    const [docs, count] = await Promise.all([
      (async () => {
        let query = Product.find(filter, LISTING_PROJECTION)
          .populate('categories', 'title slug sortOrder')
          .sort(sortOrder)
          .skip(skip)
          .limit(limit);
        if (useNameCollation) {
          query = query.collation({ locale: 'en', strength: 2 });
        }
        return query.lean() as unknown as Promise<Record<string, unknown>[]>;
      })(),
      Product.countDocuments(filter),
    ]);
    productsResult = docs;
    total = count;
  }
  const productIds = productsResult.map((p) => new mongoose.Types.ObjectId(String(p._id)));
  const ratingMap = await loadRatingMap(productIds);
  const enriched = attachRatings(productsResult, ratingMap);

  return {
    data: enriched,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  };
}
