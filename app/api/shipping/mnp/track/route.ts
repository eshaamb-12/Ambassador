import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/backend/config/db';
import Order from '@/backend/models/Order.model';
import { requireAdmin } from '@/backend/lib/adminAuth';
import { isMnpConfigured, mnpTrackConsignment, MnpCourierError } from '@/lib/mnpCourier';
import { syncMnpTrackingForOrder } from '@/lib/mnpSyncTracking';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** GET /api/shipping/mnp/track?consignment=...&orderId=... — M&P CN tracking (read-only sync). */
export async function GET(req: NextRequest) {
  const authError = await requireAdmin(req);
  if (authError) return authError;

  try {
    if (!isMnpConfigured()) {
      return NextResponse.json(
        { success: false, message: 'M&P Courier is not configured.' },
        { status: 503 },
      );
    }

    const { searchParams } = req.nextUrl;
    const consignmentParam = searchParams.get('consignment')?.trim() ?? '';
    const orderId = searchParams.get('orderId')?.trim() ?? '';

    if (orderId) {
      await connectDB();
      const existing = await Order.findById(orderId)
        .select('mnpConsignmentNumber mnpOrderReferenceId mnpTrackingError')
        .lean();
      if (!existing?.mnpConsignmentNumber && !existing?.mnpOrderReferenceId) {
        return NextResponse.json(
          { success: false, message: 'No M&P consignment linked to this order yet.' },
          { status: 404 },
        );
      }

      const { tracking } = await syncMnpTrackingForOrder(orderId);
      if (!tracking) {
        const refreshed = await Order.findById(orderId)
          .select('mnpConsignmentNumber mnpTrackingError')
          .lean();
        return NextResponse.json(
          {
            success: false,
            message:
              refreshed?.mnpTrackingError?.trim() ||
              'M&P tracking could not be loaded. Re-paste the consignment from the portal (check every digit).',
            data: {
              consignmentNumber: refreshed?.mnpConsignmentNumber,
            },
          },
          { status: 422 },
        );
      }
      return NextResponse.json({ success: true, data: tracking });
    }

    if (consignmentParam) {
      const tracking = await mnpTrackConsignment(consignmentParam);
      return NextResponse.json({ success: true, data: tracking });
    }

    return NextResponse.json(
      { success: false, message: 'consignment or orderId is required.' },
      { status: 400 },
    );
  } catch (err) {
    console.error('[GET /api/shipping/mnp/track]', err);
    const message = err instanceof MnpCourierError ? err.message : 'M&P tracking failed.';
    return NextResponse.json({ success: false, message }, { status: 502 });
  }
}
