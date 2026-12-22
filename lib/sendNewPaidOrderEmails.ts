import type { IOrder } from '@/backend/models/Order.model';
import {
  sendNewOrderAdminNotificationEmail,
  sendOrderConfirmationEmail,
  type OrderConfirmationEmailPayload,
} from '@/utils/email.util';

export function orderToEmailPayload(
  order: Pick<
    IOrder,
    | 'orderNumber'
    | 'customerName'
    | 'customerEmail'
    | 'customerPhone'
    | 'items'
    | 'subtotal'
    | 'deliveryCharges'
    | 'totalAmount'
    | 'shippingAddress'
    | 'deliveryNotes'
    | 'paymentId'
    | 'transactionId'
    | 'gatewayMethod'
    | 'mnpConsignmentNumber'
    | 'mnpOrderReferenceId'
    | 'mnpBookingError'
    | 'paidAt'
  >,
  paymentMethod?: string,
): OrderConfirmationEmailPayload & {
  customerPhone: string;
  dbOrderId?: string;
  mnpConsignmentNumber?: string;
  mnpBookingError?: string;
} {
  const paidAt =
    order.paidAt instanceof Date
      ? order.paidAt.toISOString()
      : order.paidAt
        ? String(order.paidAt)
        : new Date().toISOString();

  return {
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    orderNumber: order.orderNumber,
    paymentId: order.paymentId ?? order.transactionId,
    paidAt,
    items: order.items.map((item) => ({
      productName: item.productName,
      quantity: item.quantity,
      price: item.price,
      total: item.total,
    })),
    subtotal: order.subtotal,
    deliveryCharges: order.deliveryCharges,
    totalAmount: order.totalAmount,
    shippingAddress: {
      street: order.shippingAddress.street,
      city: order.shippingAddress.city,
      country: order.shippingAddress.country ?? 'Pakistan',
    },
    deliveryNotes: order.deliveryNotes ?? '',
    paymentMethod: paymentMethod ?? order.gatewayMethod ?? 'Online',
    mnpConsignmentNumber: order.mnpConsignmentNumber ?? order.mnpOrderReferenceId ?? undefined,
    mnpBookingError: order.mnpBookingError ?? undefined,
  };
}

/** Customer confirmation + admin inbox alert (best-effort, never throws). */
export async function sendNewPaidOrderEmails(
  order: Parameters<typeof orderToEmailPayload>[0],
  paymentMethod?: string,
): Promise<void> {
  const payload = orderToEmailPayload(order, paymentMethod);

  if (payload.customerEmail?.trim()) {
    const customerResult = await sendOrderConfirmationEmail(payload);
    if (!customerResult.ok) {
      console.error('[sendNewPaidOrderEmails] customer email failed:', customerResult.error);
    }
  }

  const adminResult = await sendNewOrderAdminNotificationEmail(payload);
  if (!adminResult.ok) {
    console.error('[sendNewPaidOrderEmails] admin email failed:', adminResult.error);
  }
}