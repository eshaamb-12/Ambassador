import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import connectDB from '@/backend/config/db';
import Category from '@/backend/models/Category.model';
import { requireAdmin } from '@/backend/lib/adminAuth';
import {
  listCategoryProductsForAdminOrdering,
  saveCategoryProductOrder,
} from '@/backend/lib/categoryProductOrder';
import { productsCategoryPath, usedEquipmentCategoryPath } from '@/lib/siteRoutes';

function parseProductType(raw: string | null): string {
  if (raw === 'used') return 'used';
  if (raw === 'main') return 'main';
  return 'main';
}

function revalidateCategoryListings(slug: string | undefined) {
  const normalized = typeof slug === 'string' ? slug.trim().toLowerCase() : '';
  revalidatePath('/products');
  revalidatePath('/used-equipment');
  revalidateTag('storefront-products', { expire: 0 });
  revalidateTag('storefront-categories', { expire: 0 });
  if (normalized) {
    revalidatePath(productsCategoryPath(normalized));
    revalidatePath(usedEquipmentCategoryPath(normalized));
  }
}

/** GET — products in category for drag-and-drop ordering */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authError = await requireAdmin(req);
  if (authError) return authError;

  try {
    await connectDB();
    const { id } = await params;
    const productType = parseProductType(req.nextUrl.searchParams.get('productType'));
    const data = await listCategoryProductsForAdminOrdering(id, productType);
    return NextResponse.json({ success: true, data }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error.';
    const status = message.includes('not found') ? 404 : message.includes('Invalid') ? 400 : 500;
    if (status === 500) console.error('[GET /api/admin/categories/[id]/product-order]', error);
    return NextResponse.json({ success: false, message }, { status });
  }
}

/** PATCH — save product order for the selected category */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authError = await requireAdmin(req);
  if (authError) return authError;

  try {
    await connectDB();
    const { id } = await params;
    const body = await req.json();
    const orderedProductIds = body?.orderedProductIds;
    const productType = parseProductType(
      typeof body?.productType === 'string' ? body.productType : req.nextUrl.searchParams.get('productType'),
    );

    if (!Array.isArray(orderedProductIds) || orderedProductIds.length === 0) {
      return NextResponse.json(
        { success: false, message: 'orderedProductIds array is required.' },
        { status: 400 },
      );
    }

    await saveCategoryProductOrder(id, orderedProductIds.map(String), productType);

    const cat = await Category.findById(id).select('slug').lean();
    revalidateCategoryListings(cat?.slug);

    return NextResponse.json({ success: true, message: 'Product order saved.' }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error.';
    const status =
      message.includes('not found') ? 404 : message.includes('Invalid') || message.includes('Duplicate') || message.includes('not in') ? 400 : 500;
    if (status === 500) console.error('[PATCH /api/admin/categories/[id]/product-order]', error);
    return NextResponse.json({ success: false, message }, { status });
  }
}