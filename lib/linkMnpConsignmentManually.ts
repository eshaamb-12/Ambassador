import type { HydratedDocument } from 'mongoose';
import connectDB from '@/backend/config/db';
import Order from '@/backend/models/Order.model';
import type { IOrder } from '@/backend/models/Order.model';
import {
  normalizeMnpConsignmentNumber,
  resolveMnpConsignmentWithTracking,
} from '@/lib/mnpResolveConsignment';
import { applyMnpTrackingToOrder } from '@/lib/mnpSyncTracking';

export { normalizeMnpConsignmentNumber } from '@/lib/mnpResolveConsignment';

/** Attach an M&P CN booked in the portal when API auto-book failed or was skipped. */
export async function linkMnpConsignmentManually(
  lookup: { orderId?: string; orderNumber?: string },
  consignmentRaw: string,
  options?: { replaceExisting?: boolean },
): Promise<IOrder> {
  await connectDB();

  const { consignment, tracking, corrected } = await resolveMnpConsignmentWithTracking(
    consignmentRaw,
  );

  let order: HydratedDocument<IOrder> | null = null;
  if (lookup.orderId?.trim()) {
    order = await Order.findById(lookup.orderId.trim());
  } else if (lookup.orderNumber?.trim()) {
    order = await Order.findOne({ orderNumber: lookup.orderNumber.trim() });
  }

  if (!order) {
    throw new Error('Order not found.');
  }

  const existingDigits = normalizeMnpConsignmentNumber(
    order.mnpConsignmentNumber ?? order.mnpOrderReferenceId ?? '',
  );
  if (existingDigits && existingDigits !== consignment && !options?.replaceExisting) {
    throw new Error(
      `Order already has consignment ${existingDigits}. Use update consignment to overwrite.`,
    );
  }

  order.mnpConsignmentNumber = consignment;
  order.mnpOrderReferenceId = consignment;
  order.mnpBookingError = undefined;
  order.mnpTrackingError = undefined;
  order.mnpBookedAt = order.mnpBookedAt ?? new Date();
  order.mnpBookingMessage = corrected
    ? `Linked from M&P portal (corrected to ${consignment}).`
    : 'Linked manually from M&P portal.';
  if (tracking.trackingStatus) {
    order.mnpTrackingStatus = tracking.trackingStatus;
  } else if (!order.mnpTrackingStatus?.trim()) {
    order.mnpTrackingStatus = 'Booked';
  }

  await applyMnpTrackingToOrder(order, tracking);
  await order.save();

  const refreshed = await Order.findById(order._id);
  if (!refreshed) throw new Error('Order not found after update.');
  return refreshed;
}