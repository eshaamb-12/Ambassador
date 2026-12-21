import connectDB from '@/backend/config/db';
import Order from '@/backend/models/Order.model';
import type { IOrder } from '@/backend/models/Order.model';
import { isMnpConfigured, MnpCourierError, type MnpTrackingResult } from '@/lib/mnpCourier';
import {
  mnpTrackingIsValid,
  resolveMnpConsignmentWithTracking,
} from '@/lib/mnpResolveConsignment';

export type MnpTrackingSyncPatch = {
  mnpTrackingStatus?: string;
  status?: IOrder['status'];
  deliveryDate?: Date;
};

function mapMnpStatusToOrderStatus(mnpStatus: string): IOrder['status'] | null {
  const normalized = mnpStatus.toLowerCase();
  if (normalized.includes('deliver')) return 'delivered';
  if (
    normalized.includes('transit') ||
    normalized.includes('dispatch') ||
    normalized.includes('out for') ||
    normalized.includes('book')
  ) {
    return 'shipped';
  }
  return null;
}

function buildMnpTrackingPatch(
  order: Pick<IOrder, 'status'>,
  tracking: MnpTrackingResult,
): MnpTrackingSyncPatch {
  const patch: MnpTrackingSyncPatch = {};

  if (tracking.trackingStatus) {
    patch.mnpTrackingStatus = tracking.trackingStatus;
  }

  const mappedStatus = tracking.trackingStatus
    ? mapMnpStatusToOrderStatus(tracking.trackingStatus)
    : null;

  if (mappedStatus === 'delivered' && order.status !== 'cancelled') {
    patch.status = 'delivered';
    patch.deliveryDate = new Date();
  } else if (
    mappedStatus === 'shipped' &&
    (order.status === 'processing' || order.status === 'confirmed' || order.status === 'pending')
  ) {
    patch.status = 'shipped';
  }

  return patch;
}

/** Apply live M&P tracking onto an in-memory order document (then save). */
export function applyMnpTrackingToOrder(
  order: Pick<IOrder, 'status' | 'mnpTrackingStatus' | 'deliveryDate'>,
  tracking: MnpTrackingResult,
): void {
  const patch = buildMnpTrackingPatch(order, tracking);
  if (patch.mnpTrackingStatus) order.mnpTrackingStatus = patch.mnpTrackingStatus;
  if (patch.status) order.status = patch.status;
  if (patch.deliveryDate) order.deliveryDate = patch.deliveryDate;
}

/** Fetch latest tracking from M&P and persist status on the order. */
export async function syncMnpTrackingForOrder(
  orderId: string,
): Promise<{ tracking: MnpTrackingResult | null; patch: MnpTrackingSyncPatch }> {
  if (!isMnpConfigured()) {
    return { tracking: null, patch: {} };
  }

  await connectDB();
  const order = await Order.findById(orderId);
  if (!order) {
    return { tracking: null, patch: {} };
  }

  let consignment = (order.mnpConsignmentNumber ?? order.mnpOrderReferenceId ?? '').trim();
  if (!consignment) {
    return { tracking: null, patch: {} };
  }

  let tracking: MnpTrackingResult;
  try {
    const resolved = await resolveMnpConsignmentWithTracking(consignment);
    tracking = resolved.tracking;
    if (resolved.corrected) {
      consignment = resolved.consignment;
      order.mnpConsignmentNumber = resolved.consignment;
      order.mnpOrderReferenceId = resolved.consignment;
      await Order.findByIdAndUpdate(orderId, {
        $set: {
          mnpConsignmentNumber: resolved.consignment,
          mnpOrderReferenceId: resolved.consignment,
          mnpBookingMessage: `Consignment corrected to ${resolved.consignment} via M&P tracking.`,
        },
        $unset: { mnpBookingError: '', mnpTrackingError: '' },
      });
    }
  } catch (err) {
    const message =
      err instanceof MnpCourierError
        ? err.message
        : 'M&P tracking sync failed. Verify the consignment number in the portal.';
    await Order.findByIdAndUpdate(orderId, { $set: { mnpTrackingError: message } });
    return { tracking: null, patch: {} };
  }

  if (!mnpTrackingIsValid(tracking)) {
    await Order.findByIdAndUpdate(orderId, {
      $set: {
        mnpTrackingError:
          'M&P returned no tracking events for this consignment. Check the number in the portal and update it below.',
      },
    });
    return { tracking: null, patch: {} };
  }

  const patch = buildMnpTrackingPatch(order, tracking);

  if (Object.keys(patch).length > 0) {
    await Order.findByIdAndUpdate(orderId, { $set: patch, $unset: { mnpTrackingError: '' } });
  } else {
    await Order.findByIdAndUpdate(orderId, { $unset: { mnpTrackingError: '' } });
  }

  return { tracking, patch };
}

/** Sync M&P tracking for multiple orders (best-effort, parallel). */
export async function syncMnpTrackingForOrders(
  orderIds: string[],
  concurrency = 5,
): Promise<void> {
  if (!isMnpConfigured() || orderIds.length === 0) return;

  for (let i = 0; i < orderIds.length; i += concurrency) {
    const batch = orderIds.slice(i, i + concurrency);
    await Promise.allSettled(batch.map((id) => syncMnpTrackingForOrder(id)));
  }
}
