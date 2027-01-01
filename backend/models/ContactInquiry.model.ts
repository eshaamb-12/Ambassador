import mongoose, { Document, Model, Schema } from 'mongoose';

/**
 * Contact-us submissions.
 *
 * Added for the ERP integration. Before this, /api/contact validated the form,
 * sent two emails and kept nothing — so a failed send was a silently lost
 * inquiry and there was no way to retry one. Persisting first makes the ERP push
 * (and the email) recoverable.
 */
export interface IContactInquiry extends Document {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  /** Showroom-visit details. Kept as fields rather than folded into `message`
   *  the way the email template does it, so ERP receives them structurally. */
  visitBranch?: string;
  visitDate?: string;
  visitTimeSlot?: string;
  inquiryEmailSent: boolean;
  erpSyncStatus: 'pending' | 'synced' | 'failed';
  /** ERPNext Lead name, once created. */
  erpLead?: string;
  erpSyncError?: string;
  erpSyncAttempts: number;
  erpSyncedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const contactInquirySchema = new Schema<IContactInquiry>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, default: '', trim: true },
    subject: { type: String, required: true, trim: true },
    message: { type: String, default: '' },
    visitBranch: { type: String, trim: true },
    visitDate: { type: String, trim: true },
    visitTimeSlot: { type: String, trim: true },
    inquiryEmailSent: { type: Boolean, default: false },
    erpSyncStatus: {
      type: String,
      enum: ['pending', 'synced', 'failed'],
      default: 'pending',
    },
    erpLead: { type: String, trim: true },
    erpSyncError: { type: String, trim: true },
    erpSyncAttempts: { type: Number, default: 0, min: 0 },
    erpSyncedAt: { type: Date },
  },
  { timestamps: true }
);

contactInquirySchema.index({ createdAt: -1 });
contactInquirySchema.index({ email: 1 });
// Drives the ERP reconciliation sweep: unsynced inquiries, oldest first.
contactInquirySchema.index({ erpSyncStatus: 1, createdAt: 1 });

if (process.env.NODE_ENV !== 'production' && mongoose.models.ContactInquiry) {
  delete (mongoose.models as Record<string, unknown>).ContactInquiry;
}

const ContactInquiry: Model<IContactInquiry> =
  mongoose.models.ContactInquiry ??
  mongoose.model<IContactInquiry>('ContactInquiry', contactInquirySchema);

export default ContactInquiry;
