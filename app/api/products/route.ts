import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/backend/config/db';
import { PUBLIC_PRODUCTS_PAGE_LIMIT } from '@/backend/lib/queryPublicProducts';
import { getPublicProductsCached } from '@/lib/server/cachedPublicProducts';

/** SSR/CDN may cache briefly; browsers must revalidate (client uses cache: no-store). */
const LISTING_CACHE_HEADERS = {
  'Cache-Control': 'private, no-cache, no-store, must-revalidate',
} as const;

/** GET /api/products?page=1&limit=12&search=...&category=... */
export async function GET(req: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);
    const seedRaw = parseInt(searchParams.get('seed') ?? '', 10);

    const result = await getPublicProductsCached({
      search: searchParams.get('search') ?? '',
      categoryTitle: searchParams.get('category') ?? '',
      page: Math.max(1, parseInt(searchParams.get('page') ?? '1', 10)),
      limit: Math.min(
        50,
        parseInt(searchParams.get('limit') ?? String(PUBLIC_PRODUCTS_PAGE_LIMIT), 10),
      ),
      minPrice: parseFloat(searchParams.get('minPrice') ?? '0') || 0,
      maxPrice: parseFloat(searchParams.get('maxPrice') ?? '0') || 0,
      brandsRaw: searchParams.get('brands') ?? '',
      featsRaw: searchParams.get('features') ?? '',
      onSale: searchParams.get('sale') === '1',
      sortBy: searchParams.get('sort') ?? 'random',
      excludeId: searchParams.get('exclude') ?? '',
      usedOnly: searchParams.get('used') === '1' || searchParams.get('used') === 'true',
      seed: Number.isFinite(seedRaw) ? seedRaw : undefined,
    });

    return NextResponse.json({ success: true, ...result }, { status: 200, headers: LISTING_CACHE_HEADERS });
  } catch (error) {
    console.error('[GET /api/products]', error);
    return NextResponse.json({ success: false, message: 'Server error.' }, { status: 500 });
  }
}
