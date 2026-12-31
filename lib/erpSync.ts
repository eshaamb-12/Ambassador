/**
 * Outbound push to ERPNext.
 *
 * Design rules, in order of importance:
 *
 *  1. These functions NEVER throw to the caller. An ERP outage must not break
 *     checkout or the contact form. Failures are recorded on the document as
 *     erpSyncStatus:'failed' and swept up later.
 *  2. Correctness does not depend on the push succeeding. Every Order and
 *     ContactInquiry is created with erpSyncStatus:'pending' by schema default,
 *     so the reconciliation poller finds anything that was missed — including
 *     orders created by code paths that forget to call these.
 *  3. Credentials are read at request time from the environment, so they can be
 *     rotated with a restart and never reach the client bundle.
 */
import Order, { type IOrder } from '@/backend/models/Order.model';
import ContactInquiry, { type IContactInquiry } from '@/backend/models/ContactInquiry.model';

const ERP_METHOD_BASE = '/api/method/ambassador_website_integration.website.inbound';
const TIMEOUT_MS = 15_000;

type ErpResult = { ok: true; data: Record<string, unknown> } | { ok: false; error: string };

function erpConfig(): { baseUrl: string; token: string } | null {
  const baseUrl = process.env.ERP_BASE_URL?.trim().replace(/\/+$/, '');
  const apiKey = process.env.ERP_API_KEY?.trim();
  const apiSecret = process.env.ERP_API_SECRET?.trim();

  if (!baseUrl || !apiKey || !apiSecret) return null;

  // Never send credentials in clear.
  if (!baseUrl.startsWith('https://') && !baseUrl.startsWith('http://localhost')) {
    console.error('[erpSync] ERP_BASE_URL must use https — refusing to send credentials.');
    return null;
  }

  return { baseUrl, token: `${apiKey}:${apiSecret}` };
}

/** Returns true when the ERP integration is configured for this environment. */
export function isErpSyncEnabled(): boolean {
  return erpConfig() !== null;
}

async function postToErp(method: string, payload: unknown): Promise<ErpResult> {
  const config = erpConfig();
  if (!config) return { ok: false, error: 'ERP sync is not configured.' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(`${config.baseUrl}${ERP_METHOD_BASE}.${method}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `token ${config.token}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: 'no-store',
    });

    const text = await res.text();
    let body: Record<string, unknown> = {};
    try {
      body = text ? JSON.parse(text) : {};
    } catch {
      body = {};
    }

    if (!res.ok) {
      // Frappe puts the readable reason in `exception`; fall back to the status.
      const reason =
        (typeof body.exception === 'string' && body.exception) ||
        (typeof body.message === 'string' && body.message) ||
        `HTTP ${res.status}`;
      return { ok: false, error: String(reason).slice(0, 500) };
    }

    const message = (body.message ?? {}) as Record<string, unknown>;
    return { ok: true, data: message };
  } catch (err) {
    const reason =
      err instanceof Error && err.name === 'AbortError'
        ? `Timed out after ${TIMEOUT_MS}ms`
        : err instanceof Error
          ? err.message
          : 'Unknown error';
    return { ok: false, error: String(reason).slice(0, 500) };
  } finally {
    clearTimeout(timer);
  }
}

function buildOrderPayload(order: IOrder) {
  const address = order.shippingAddress ?? ({} as IOrder['shippingAddress']);
  return {
    orderNumber: order.orderNumber,
    orderId: String(order._id),
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    currency: order.currency,
    subtotal: order.subtotal,
    deliveryCharges: order.deliveryCharges,
    totalAmount: order.totalAmount,
    // Recorded on the Sales Order for visibility; it does not gate creation.
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    createdAt: order.createdAt?.toISOString?.() ?? null,
    shippingAddress: {
      street: address?.street ?? '',
      city: address?.city ?? '',
      state: address?.state ?? '',
      zipCode: address?.zipCode ?? '',
      country: address?.country ?? 'Pakistan',
    },
    deliveryNotes: order.deliveryNotes ?? '',
    notes: order.notes ?? '',
    items: (order.items ?? []).map((item) => ({
      productId: item.productId,
      productName: item.productName,
      sku: item.sku,
      variantId: item.variantId,
      variantName: item.variantName,
      quantity: item.quantity,
      price: item.price,
      total: item.total,
    })),
  };
}

/** Push one order to ERP and record the outcome. Never throws. */
export async function pushOrderToErp(order: IOrder): Promise<void> {
  if (!isErpSyncEnabled()) return;

  const result = await postToErp('receive_order', buildOrderPayload(order));

  try {
    if (result.ok) {
      // ERP reports `duplicate` when the order already synced — that is success.
      await Order.updateOne(
        { _id: order._id },
        {
          $set: {
            erpSyncStatus: 'synced',
            erpSalesOrder: String(result.data.sales_order ?? ''),
            erpSyncedAt: new Date(),
            erpSyncError: '',
          },
          $inc: { erpSyncAttempts: 1 },
        }
      );
    } else {
      console.error('[erpSync] order %s failed: %s', order.orderNumber, result.error);
      await Order.updateOne(
        { _id: order._id },
        { $set: { erpSyncStatus: 'failed', erpSyncError: result.error }, $inc: { erpSyncAttempts: 1 } }
      );
    }
  } catch (dbErr) {
    // Recording the outcome failed; the row stays 'pending' and gets swept later.
    console.error('[erpSync] could not record order sync state:', dbErr);
  }
}

function buildInquiryPayload(inquiry: IContactInquiry) {
  return {
    inquiryId: String(inquiry._id),
    name: inquiry.name,
    email: inquiry.email,
    phone: inquiry.phone,
    subject: inquiry.subject,
    message: inquiry.message,
    visitBranch: inquiry.visitBranch ?? '',
    visitDate: inquiry.visitDate ?? '',
    visitTimeSlot: inquiry.visitTimeSlot ?? '',
    createdAt: inquiry.createdAt?.toISOString?.() ?? null,
  };
}

/** Push one contact inquiry to ERP and record the outcome. Never throws. */
export async function pushInquiryToErp(inquiry: IContactInquiry): Promise<void> {
  if (!isErpSyncEnabled()) return;

  const result = await postToErp('receive_inquiry', buildInquiryPayload(inquiry));

  try {
    if (result.ok) {
      await ContactInquiry.updateOne(
        { _id: inquiry._id },
        {
          $set: {
            erpSyncStatus: 'synced',
            erpLead: String(result.data.lead ?? ''),
            erpSyncedAt: new Date(),
            erpSyncError: '',
          },
          $inc: { erpSyncAttempts: 1 },
        }
      );
    } else {
      console.error('[erpSync] inquiry %s failed: %s', String(inquiry._id), result.error);
      await ContactInquiry.updateOne(
        { _id: inquiry._id },
        { $set: { erpSyncStatus: 'failed', erpSyncError: result.error }, $inc: { erpSyncAttempts: 1 } }
      );
    }
  } catch (dbErr) {
    console.error('[erpSync] could not record inquiry sync state:', dbErr);
  }
}
