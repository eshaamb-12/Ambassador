/**
 * Link an M&P consignment to an order (portal manual booking).
 *
 * Usage: node scripts/link-mnp-consignment.mjs ORD-1797401245754 14265595510009
 */
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import mongoose from 'mongoose';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '..', '.env.local') });

const orderNumber = process.argv[2];
const consignment = (process.argv[3] ?? '').replace(/\D/g, '');

if (!orderNumber || !consignment) {
  console.error('Usage: node scripts/link-mnp-consignment.mjs <orderNumber> <consignment>');
  process.exit(1);
}

const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGO_URI (or MONGODB_URI) is not set in .env.local');
  process.exit(1);
}

const orderSchema = new mongoose.Schema({}, { strict: false, collection: 'orders' });
const Order = mongoose.models._LinkMnpOrder ?? mongoose.model('_LinkMnpOrder', orderSchema);

await mongoose.connect(uri);

const order = await Order.findOne({ orderNumber: orderNumber.trim() });
if (!order) {
  console.error('Order not found:', orderNumber);
  process.exit(1);
}

await Order.updateOne(
  { _id: order._id },
  {
    $set: {
      mnpConsignmentNumber: consignment,
      mnpOrderReferenceId: consignment,
      mnpBookingMessage: 'Linked manually from M&P portal.',
      mnpBookedAt: order.mnpBookedAt ?? new Date(),
      mnpTrackingStatus: order.mnpTrackingStatus || 'Booked',
      status:
        order.status === 'processing' || order.status === 'confirmed' ? 'shipped' : order.status,
    },
    $unset: { mnpBookingError: '' },
  },
);

console.log('Linked', orderNumber, '→ consignment', consignment);
await mongoose.disconnect();