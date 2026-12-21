/**
 * Re-sync one order with M&P (fixes wrong CN digit + updates Delivered status).
 * Usage: node scripts/repair-mnp-tracking.mjs ORD-1797401245754
 */
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '..', '.env.local') });

const orderNumber = process.argv[2]?.trim();
if (!orderNumber) {
  console.error('Usage: node scripts/repair-mnp-tracking.mjs <orderNumber>');
  process.exit(1);
}

const trackingId = process.env.MNP_TRACKING_ID?.trim() || '4';
const trackingBase = (
  process.env.MNP_TRACKING_BASE_URL?.trim() || 'https://tracking.mulphilog.com.pk'
).replace(/\/+$/, '');

function digits(raw) {
  return String(raw ?? '').replace(/\D/g, '');
}

function trackingValid(json) {
  const first = Array.isArray(json) ? json[0] : json;
  if (!first) return false;
  if (String(first.isSuccess ?? '').toLowerCase() === 'true') return true;
  const detail = first.tracking_Details?.[0];
  const events = detail?.CNTrackingDetail;
  return Array.isArray(events) && events.length > 0;
}

function latestStatus(json) {
  const first = Array.isArray(json) ? json[0] : json;
  const events = first?.tracking_Details?.[0]?.CNTrackingDetail;
  if (!Array.isArray(events) || !events[0]) return null;
  return String(events[0].TrackingStatus ?? '').trim() || null;
}

async function fetchTrack(cn) {
  const url = `${trackingBase}/api/CNTracking?consignment=${encodeURIComponent(cn)}&id=${encodeURIComponent(trackingId)}`;
  const res = await fetch(url);
  const body = await res.json().catch(() => null);
  return { ok: res.ok, body };
}

async function resolveCn(input) {
  const base = digits(input);
  let { body } = await fetchTrack(base);
  if (trackingValid(body)) return { cn: base, body, corrected: false };

  for (let i = 0; i <= base.length; i++) {
    const candidate = `${base.slice(0, i)}0${base.slice(i)}`;
    if (candidate === base) continue;
    const next = await fetchTrack(candidate);
    if (trackingValid(next.body)) return { cn: candidate, body: next.body, corrected: true };
  }
  return null;
}

const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGO_URI is not set');
  process.exit(1);
}

await mongoose.connect(uri);
const order = await mongoose.connection.db
  .collection('orders')
  .findOne({ orderNumber });
if (!order) {
  console.error('Order not found:', orderNumber);
  process.exit(1);
}

const current = digits(order.mnpConsignmentNumber || order.mnpOrderReferenceId);
if (!current) {
  console.error('No M&P consignment on this order.');
  process.exit(1);
}

console.log('Current CN:', current);
const resolved = await resolveCn(current);
if (!resolved) {
  console.error('M&P does not recognize this consignment. Paste the correct CN from the portal.');
  process.exit(1);
}

const status = latestStatus(resolved.body);
const patch = {
  mnpConsignmentNumber: resolved.cn,
  mnpOrderReferenceId: resolved.cn,
  mnpTrackingStatus: status || order.mnpTrackingStatus || 'Booked',
};
if (resolved.corrected) {
  patch.mnpBookingMessage = `Consignment corrected to ${resolved.cn} via repair script.`;
}
if (status && /deliver/i.test(status)) {
  patch.status = 'delivered';
  patch.deliveryDate = new Date();
}

await mongoose.connection.db.collection('orders').updateOne(
  { _id: order._id },
  {
    $set: patch,
    $unset: { mnpTrackingError: '' },
  },
);

console.log('Updated CN:', resolved.cn, resolved.corrected ? '(auto-corrected)' : '');
console.log('M&P status:', status || '(unchanged)');
console.log('Done.');
await mongoose.disconnect();