import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';

import connectDB from '@/backend/config/db';
import Order from '@/backend/models/Order.model';
import ContactInquiry from '@/backend/models/ContactInquiry.model';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_LIMIT = 100;

/**
 * Reconciliation feed for the ERP poller.
 *
 * The website has no cron (plain `next start` on Hostinger), so it cannot retry
 * failed pushes on its own. ERP already runs a scheduler, so it pulls anything
 * still unsynced from here. This is the guarantee behind the opportunistic
 * pushes in the order and contact routes.
 *
 * ERP authenticates with a shared secret: the reverse direction cannot use
 * Frappe token auth, because this side is not a Frappe app.
 */
function isAuthorised(req: NextRequest): boolean {
  const expected = process.env.ERP_WEBSITE_SECRET?.trim();
  if (!expected) return false;

  const provided = req.headers.get('x-erp-secret')?.trim() ?? '';
  if (!provided) return false;

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  // timingSafeEqual throws on length mismatch, so compare lengths first.
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: NextRequest) {
  if (!isAuthorised(req)) {
    return NextResponse.json({ success: false, message: 'Unauthorised.' }, { status: 401 });
  }

  try {
    await connectDB();

    const url = new URL(req.url);
    const limit = Math.min(Number(url.searchParams.get('limit')) || 25, MAX_LIMIT);

    // 'pending' and 'failed' are both unsynced; oldest first so nothing starves.
    const filter = { erpSyncStatus: { $in: ['pending', 'failed'] } };

    const [orders, inquiries] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: 1 })
        .limit(limit)
        .select(
          'orderNumber customerName customerEmail customerPhone currency subtotal deliveryCharges ' +
            'totalAmount paymentStatus paymentMethod shippingAddress deliveryNotes notes items ' +
            'createdAt erpSyncStatus erpSyncAttempts erpSyncError'
        )
        .lean(),
      ContactInquiry.find(filter)
        .sort({ createdAt: 1 })
        .limit(limit)
        .select(
          'name email phone subject message visitBranch visitDate visitTimeSlot ' +
            'createdAt erpSyncStatus erpSyncAttempts erpSyncError'
        )
        .lean(),
    ]);

    return NextResponse.json(
      {
        success: true,
        counts: { orders: orders.length, inquiries: inquiries.length },
        orders: orders.map((o) => ({ ...o, orderId: String(o._id) })),
        inquiries: inquiries.map((i) => ({ ...i, inquiryId: String(i._id) })),
      },
      { headers: { 'Cache-Control': 'no-store, private' } }
    );
  } catch (err) {
    console.error('[GET /api/integration/pending]', err);
    return NextResponse.json(
      { success: false, message: 'Failed to list pending records.' },
      { status: 500 }
    );
  }
}
