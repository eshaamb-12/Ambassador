import type { HydratedDocument } from 'mongoose';
import connectDB from '@/backend/config/db';
import Order from '@/backend/models/Order.model';
import type { IOrder } from '@/backend/models/Order.model';
import { syncMnpTrackingForOrder } from '@/lib/mnpSyncTracking';

export function normalizeMnpConsignmentNumber(raw: string): string {
  return raw.replace(/\D/g, '').trim();
}

/** Attach an M&P CN booked in the portal when API auto-book failed or was skipped. */
export async function linkMnpConsignmentManually(
  lookup: { orderId?: string; orderNumber?: string },
  consignmentRaw: string,
  options?: { replaceExisting?: boolean },
): Promise<IOrder> {
  const consignment = normalizeMnpConsignmentNumber(consignmentRaw);
  if (consignment.length < 10) {
    throw new Error('Enter a valid M&P consignment number (digits only, usually 12–14 characters).');
  }

  await connectDB();

  let order: HydratedDocument<IOrder> | null = null;
  if (lookup.orderId?.trim()) {
    order = await Order.findById(lookup.orderId.trim());
  } else if (lookup.orderNumber?.trim()) {
    order = await Order.findOne({ orderNumber: lookup.orderNumber.trim() });
  }

  if (!order) {
    throw new Error('Order not found.');
  }

  const existing = order.mnpConsignmentNumber ?? order.mnpOrderReferenceId;
  if (existing && existing !== consignment && !options?.replaceExisting) {
    throw new Error(`Order already has consignment ${existing}. Pass replaceExisting to overwrite.`);
  }

  order.mnpConsignmentNumber = consignment;
  order.mnpOrderReferenceId = consignment;
  order.mnpBookingError = undefined;
  order.mnpBookedAt = order.mnpBookedAt ?? new Date();
  order.mnpBookingMessage = 'Linked manually from M&P portal.';
  if (!order.mnpTrackingStatus?.trim()) {
    order.mnpTrackingStatus = 'Booked';
  }

  if (order.status === 'processing' || order.status === 'confirmed') {
    order.status = 'shipped';
  }

  await order.save();

  try {
    await syncMnpTrackingForOrder(String(order._id));
  } catch (err) {
    console.error('[linkMnpConsignmentManually] tracking sync failed:', err);
  }

  const refreshed = await Order.findById(order._id);
  if (!refreshed) throw new Error('Order not found after update.');
  return refreshed;
}