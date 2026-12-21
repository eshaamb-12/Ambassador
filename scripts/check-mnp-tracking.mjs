/**
 * Smoke-test M&P tracking config and optionally one consignment.
 * Usage:
 *   node scripts/check-mnp-tracking.mjs
 *   node scripts/check-mnp-tracking.mjs <consignmentNumber>
 */
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '..', '.env.local') });

const trackingId = process.env.MNP_TRACKING_ID?.trim() || '4';
const trackingBase =
  (process.env.MNP_TRACKING_BASE_URL?.trim() || 'https://tracking.mulphilog.com.pk').replace(/\/+$/, '');

function maskSet(name) {
  const v = process.env[name]?.trim();
  return v ? `set (${v.length} chars)` : 'MISSING';
}

console.log('--- M&P env (values hidden) ---');
for (const k of [
  'MNP_USERNAME',
  'MNP_PASSWORD',
  'MNP_ACCOUNT_NO',
  'MNP_LOCATION_ID',
  'MNP_TRACKING_ID',
  'MNP_TRACKING_BASE_URL',
  'MNP_AUTO_BOOK',
]) {
  console.log(`  ${k}: ${maskSet(k)}${k === 'MNP_TRACKING_ID' && !process.env.MNP_TRACKING_ID ? ' (default id=4)' : ''}`);
}

const required = ['MNP_USERNAME', 'MNP_PASSWORD', 'MNP_ACCOUNT_NO'];
const missing = required.filter((k) => !process.env[k]?.trim());
console.log(missing.length ? `\nConfig: INCOMPLETE (missing ${missing.join(', ')})` : '\nConfig: OK for tracking + booking');

const cnArg = (process.argv[2] ?? '').trim();

const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!cnArg && uri) {
  try {
    await mongoose.connect(uri);
    const rows = await mongoose.connection.db
      .collection('orders')
      .find({
        $or: [
          { mnpConsignmentNumber: { $exists: true, $ne: '' } },
          { mnpOrderReferenceId: { $exists: true, $ne: '' } },
        ],
      })
      .project({
        orderNumber: 1,
        mnpConsignmentNumber: 1,
        mnpOrderReferenceId: 1,
        mnpTrackingStatus: 1,
        status: 1,
      })
      .sort({ mnpBookedAt: -1 })
      .limit(5)
      .toArray();
    console.log('\n--- Recent orders with M&P CN (up to 5) ---');
    if (!rows.length) {
      console.log('  (none — book or link a consignment first)');
    } else {
      for (const o of rows) {
        const cn = o.mnpConsignmentNumber || o.mnpOrderReferenceId;
        console.log(`  ${o.orderNumber}: CN ${cn} | tracking=${o.mnpTrackingStatus ?? '—'} | order=${o.status}`);
      }
    }
    await mongoose.disconnect();
  } catch (e) {
    console.log('\nDB skip:', e instanceof Error ? e.message : e);
  }
}

const cn = cnArg || '';
if (cn) {
  const url = `${trackingBase}/api/CNTracking?consignment=${encodeURIComponent(cn)}&id=${encodeURIComponent(trackingId)}`;
  console.log(`\n--- Tracking API test for CN ${cn} ---`);
  const res = await fetch(url);
  const text = await res.text();
  console.log(`HTTP ${res.status}`);
  try {
    const json = JSON.parse(text);
    const first = Array.isArray(json) ? json[0] : json;
    console.log('isSuccess:', first?.isSuccess);
    console.log('message:', first?.message);
    const detail = first?.tracking_Details?.[0];
    const events = detail?.CNTrackingDetail;
    console.log('events:', Array.isArray(events) ? events.length : 0);
    if (Array.isArray(events) && events[0]) {
      console.log('latest:', events[0].TrackingStatus, '—', events[0].TrackingNarration);
    }
  } catch {
    console.log(text.slice(0, 500));
  }
} else if (!process.argv[2]) {
  console.log('\nTip: node scripts/check-mnp-tracking.mjs <consignmentNumber> to test a specific CN');
}