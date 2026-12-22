import nodemailer, { type Transporter } from 'nodemailer';

let cachedTransporter: Transporter | null = null;

function resetTransporter(): void {
  cachedTransporter = null;
}

/** True when outbound email can be sent (SMTP_* env vars set). */
export function isSmtpConfigured(): boolean {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = (process.env.SMTP_PASS ?? '').trim();
  return Boolean(host && user && pass);
}

/** Gmail-compatible SMTP transport (trimmed credentials, TLS on 587). */
function getTransporter(): Transporter {
  if (cachedTransporter) return cachedTransporter;

  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT ?? '587', 10);
  const user = process.env.SMTP_USER?.trim();
  const pass = (process.env.SMTP_PASS ?? '').trim();

  if (!host || !user || !pass) {
    throw new Error('SMTP configuration is incomplete. Check SMTP_HOST, SMTP_USER, SMTP_PASS in .env.local');
  }

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    requireTLS: port === 587,
    tls: { minVersion: 'TLSv1.2' },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
  });

  return cachedTransporter;
}

export type EmailSendResult =
  | { ok: true; messageId: string; response?: string }
  | { ok: false; error: string };

// ─── HTML Templates ────────────────────────────────────────────────────────────

const baseTemplate = (title: string, body: string) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0"
          style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);max-width:600px;width:100%;">

          <!-- Header -->
          <tr>
            <td style="background:#0F4C69;padding:32px 40px;text-align:center;">
              <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:700;letter-spacing:0.5px;">
                Ambassador
              </h1>
              <p style="margin:4px 0 0;color:rgba(255,255,255,0.75);font-size:13px;">
                Commercial Kitchen Equipment
              </p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              ${body}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#f9f9f9;border-top:1px solid #eeeeee;padding:24px 40px;text-align:center;">
              <p style="margin:0;color:#999999;font-size:12px;line-height:1.6;">
                This email was sent by Ambassador commercial commercial Kitchen Equipment.<br/>
                If you did not request this, you can safely ignore it.
              </p>
              <p style="margin:12px 0 0;color:#cccccc;font-size:11px;">
                © ${new Date().getFullYear()} Ambassador commercial commercial Kitchen Equipment. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

const otpBlock = (otp: string) => `
  <div style="margin:28px 0;text-align:center;">
    <div style="display:inline-block;background:#f0f7fa;border:2px dashed #0F4C69;
                border-radius:12px;padding:20px 48px;">
      <p style="margin:0 0 6px;color:#666666;font-size:13px;text-transform:uppercase;
                letter-spacing:1px;font-weight:600;">Your OTP Code</p>
      <p style="margin:0;font-size:42px;font-weight:700;letter-spacing:10px;color:#0F4C69;">
        ${otp}
      </p>
    </div>
    <p style="margin:16px 0 0;color:#999999;font-size:13px;">
      This code expires in <strong>10 minutes</strong>.
    </p>
  </div>
`;

// ─── Email Senders ─────────────────────────────────────────────────────────────

/**
 * Send the OTP verification email after registration.
 */
export const sendVerificationEmail = async (
  to: string,
  fullName: string,
  otp: string
): Promise<void> => {
  const transporter = getTransporter();
  const fromName = process.env.SMTP_FROM_NAME ?? 'Ambassador Commercial Kitchen Equipment';
  const fromEmail = process.env.SMTP_USER!;

  const body = `
    <h2 style="margin:0 0 8px;color:#1a1a1a;font-size:22px;font-weight:700;">
      Verify Your Email Address
    </h2>
    <p style="margin:0 0 20px;color:#555555;font-size:15px;line-height:1.7;">
      Hi <strong>${fullName}</strong>,<br/>
      Thank you for creating an account with Ambassador Commercial Kitchen Equipment.
      Use the OTP code below to verify your email address and complete your registration.
    </p>

    ${otpBlock(otp)}

    <p style="margin:24px 0 0;color:#555555;font-size:14px;line-height:1.7;">
      If you did not create an account, please ignore this email. No further action is required.
    </p>
  `;

  await transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to,
    subject: 'Verify Your Email — Ambassador Commercial Kitchen Equipment',
    html: baseTemplate('Email Verification', body),
  });
};

/**
 * Send account disabled notification email.
 */
export const sendAccountDisabledEmail = async (
  to: string,
  fullName: string,
  reason: string,
  description?: string
): Promise<void> => {
  const transporter = getTransporter();
  const fromName  = process.env.SMTP_FROM_NAME ?? 'Ambassador Commercial Kitchen Equipment';
  const fromEmail = process.env.SMTP_USER!;

  const reasonLabels: Record<string, string> = {
    policy_violation: 'Policy Violation',
    security_concern: 'Security Concern',
    inactivity:       'Inactivity',
    account_issue:    'Account Issue',
    other:            'Other',
  };

  const readableReason = reasonLabels[reason] ?? reason;

  const body = `
    <h2 style="margin:0 0 8px;color:#1a1a1a;font-size:22px;font-weight:700;">
      Your Account Has Been Disabled
    </h2>
    <p style="margin:0 0 20px;color:#555555;font-size:15px;line-height:1.7;">
      Hi <strong>${fullName}</strong>,<br/>
      We are writing to inform you that your account on <strong>Ambassador Commercial Kitchen Equipment</strong>
      has been temporarily disabled by our admin team.
    </p>

    <div style="background:#fff5f5;border-left:4px solid #ef4444;border-radius:8px;padding:16px 20px;margin:0 0 24px;">
      <p style="margin:0 0 6px;font-size:13px;font-weight:600;color:#b91c1c;text-transform:uppercase;letter-spacing:0.5px;">
        Reason
      </p>
      <p style="margin:0;font-size:15px;color:#1a1a1a;font-weight:600;">${readableReason}</p>
      ${description ? `<p style="margin:8px 0 0;font-size:14px;color:#555555;">${description}</p>` : ''}
    </div>

    <p style="margin:0 0 16px;color:#555555;font-size:14px;line-height:1.7;">
      While your account is disabled you will not be able to sign in. If you believe this is
      a mistake or would like to appeal, please contact our support team by replying to this
      email or reaching out at <a href="mailto:${fromEmail}" style="color:#0F4C69;">${fromEmail}</a>.
    </p>

    <p style="margin:0;color:#999999;font-size:13px;">
      — The Ambassador Commercial Kitchen Equipment Team
    </p>
  `;

  await transporter.sendMail({
    from:    `"${fromName}" <${fromEmail}>`,
    to,
    subject: 'Your Account Has Been Disabled — Ambassador Commercial Kitchen Equipment',
    html:    baseTemplate('Account Disabled', body),
  });
};

/**
 * Send account re-enabled notification email.
 */
export const sendAccountEnabledEmail = async (
  to: string,
  fullName: string
): Promise<void> => {
  const transporter = getTransporter();
  const fromName  = process.env.SMTP_FROM_NAME ?? 'Ambassador Commercial Kitchen Equipment';
  const fromEmail = process.env.SMTP_USER!;

  const body = `
    <h2 style="margin:0 0 8px;color:#1a1a1a;font-size:22px;font-weight:700;">
      Your Account Has Been Re-Enabled
    </h2>
    <p style="margin:0 0 20px;color:#555555;font-size:15px;line-height:1.7;">
      Hi <strong>${fullName}</strong>,<br/>
      Great news! Your account on <strong>Ambassador Commercial Kitchen Equipment</strong> has been
      re-enabled by our admin team. You can now sign in and access your account as usual.
    </p>

    <div style="margin:28px 0;text-align:center;">
      <a href="${process.env.NEXT_PUBLIC_BASE_URL ?? 'https://ambassador-blue.vercel.app'}/login"
        style="display:inline-block;background:#0F4C69;color:#ffffff;text-decoration:none;
               font-size:15px;font-weight:600;padding:14px 36px;border-radius:8px;
               letter-spacing:0.3px;">
        Sign In to Your Account
      </a>
    </div>

    <p style="margin:0;color:#555555;font-size:14px;line-height:1.7;">
      If you have any questions or concerns, feel free to reach out to our support team at
      <a href="mailto:${fromEmail}" style="color:#0F4C69;">${fromEmail}</a>.
    </p>
  `;

  await transporter.sendMail({
    from:    `"${fromName}" <${fromEmail}>`,
    to,
    subject: 'Your Account Has Been Re-Enabled — Ambassador Commercial Kitchen Equipment',
    html:    baseTemplate('Account Re-Enabled', body),
  });
};

/**
 * Send the password reset OTP email.
 */
export const sendPasswordResetEmail = async (
  to: string,
  fullName: string,
  otp: string
): Promise<void> => {
  const transporter = getTransporter();
  const fromName = process.env.SMTP_FROM_NAME ?? 'Ambassador Commercial Kitchen Equipment';
  const fromEmail = process.env.SMTP_USER!;

  const body = `
    <h2 style="margin:0 0 8px;color:#1a1a1a;font-size:22px;font-weight:700;">
      Password Reset Request
    </h2>
    <p style="margin:0 0 20px;color:#555555;font-size:15px;line-height:1.7;">
      Hi <strong>${fullName}</strong>,<br/>
      We received a request to reset your password. Use the OTP code below to proceed.
      This code is valid for <strong>10 minutes</strong>.
    </p>

    ${otpBlock(otp)}

    <p style="margin:24px 0 0;color:#555555;font-size:14px;line-height:1.7;">
      If you did not request a password reset, please ignore this email.
      Your password will remain unchanged.
    </p>
  `;

  await transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to,
    subject: 'Password Reset OTP — Ambassador Commercial Kitchen Equipment',
    html: baseTemplate('Password Reset', body),
  });
};

function escapeHtmlForEmail(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const CONTACT_SUBJECT_LABELS: Record<string, string> = {
  'product-inquiry': 'Product Inquiry',
  'technical-support': 'Technical Support',
  sales: 'Sales & Quotation',
  service: 'After-Sales Service',
  'custom-kitchen': 'Custom Kitchen Project',
  'showroom-visit': 'Showroom Visit Booking',
  other: 'Other',
};

/**
 * Mailbox that receives form submissions, job applications, and order alerts.
 * Defaults to SMTP_USER (e.g. inquiry@ambassador.pk), not the public site address.
 */
export function getContactInboxEmail(): string {
  return (
    process.env.CONTACT_INBOX_EMAIL?.trim() ||
    process.env.SMTP_USER?.trim() ||
    'inquiry@ambassador.pk'
  ).toLowerCase();
}

/** Shown on the website / in customer emails (info@); not necessarily the SMTP inbox. */
export function getPublicDisplayEmail(): string {
  return (process.env.PUBLIC_CONTACT_EMAIL ?? 'info@ambassador.pk').trim();
}

/** Inbox for new-order admin alerts (same operational mailbox as contact forms). */
export function getOrderNotificationInboxEmail(): string {
  return (
    process.env.ORDER_NOTIFICATION_EMAIL?.trim() ||
    getContactInboxEmail()
  ).toLowerCase();
}

export function isOrderAdminNotificationEnabled(): boolean {
  const flag = process.env.ORDER_ADMIN_NOTIFICATIONS?.trim().toLowerCase();
  if (flag === 'false' || flag === '0' || flag === 'no') return false;
  return isSmtpConfigured();
}

export interface ContactFormPayload {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}

/** Notify the company inbox about a contact form submission. */
export async function sendContactInquiryEmail(payload: ContactFormPayload): Promise<void> {
  const transporter = getTransporter();
  const fromName = process.env.SMTP_FROM_NAME ?? 'Ambassador Commercial Kitchen Equipment';
  const fromEmail = process.env.SMTP_USER!;
  const inbox = getContactInboxEmail();

  const nameSafe = escapeHtmlForEmail(payload.name);
  const emailSafe = escapeHtmlForEmail(payload.email);
  const phoneSafe = escapeHtmlForEmail(payload.phone || '—');
  const subjectLabel = CONTACT_SUBJECT_LABELS[payload.subject] ?? payload.subject;
  const subjectSafe = escapeHtmlForEmail(subjectLabel);
  const messageSafe = escapeHtmlForEmail(payload.message).replace(/\n/g, '<br/>');

  const isShowroom = payload.subject === 'showroom-visit';
  const heading = isShowroom ? 'New Showroom Visit Request' : 'New Contact Form Message';
  const intro = isShowroom
    ? 'A visitor requested a showroom appointment via the branches page.'
    : 'A visitor submitted the contact form on your website.';

  const body = `
    <h2 style="margin:0 0 8px;color:#1a1a1a;font-size:22px;font-weight:700;">
      ${heading}
    </h2>
    <p style="margin:0 0 20px;color:#555555;font-size:15px;line-height:1.7;">
      ${intro}
    </p>

    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px;color:#333;">
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #eee;font-weight:600;width:120px;">Name</td>
        <td style="padding:10px 0;border-bottom:1px solid #eee;">${nameSafe}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #eee;font-weight:600;">Email</td>
        <td style="padding:10px 0;border-bottom:1px solid #eee;">
          <a href="mailto:${emailSafe}" style="color:#0F4C69;">${emailSafe}</a>
        </td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #eee;font-weight:600;">Phone</td>
        <td style="padding:10px 0;border-bottom:1px solid #eee;">${phoneSafe}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #eee;font-weight:600;">Subject</td>
        <td style="padding:10px 0;border-bottom:1px solid #eee;">${subjectSafe}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;font-weight:600;vertical-align:top;">Message</td>
        <td style="padding:10px 0;line-height:1.7;">${messageSafe}</td>
      </tr>
    </table>
  `;

  await transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to: inbox,
    replyTo: payload.email,
    subject: `Contact Form: ${subjectLabel} — ${payload.name}`,
    html: baseTemplate('New Contact Message', body),
  });
}

/** Auto-reply confirming receipt of the contact form. */
export async function sendContactConfirmationEmail(payload: ContactFormPayload): Promise<void> {
  const transporter = getTransporter();
  const fromName = process.env.SMTP_FROM_NAME ?? 'Ambassador Commercial Kitchen Equipment';
  const fromEmail = process.env.SMTP_USER!;
  const inbox = getContactInboxEmail();
  const nameSafe = escapeHtmlForEmail(payload.name);
  const isShowroom = payload.subject === 'showroom-visit';

  const body = `
    <h2 style="margin:0 0 8px;color:#1a1a1a;font-size:22px;font-weight:700;">
      ${isShowroom ? 'Showroom Visit Request Received' : 'We Received Your Message'}
    </h2>
    <p style="margin:0 0 20px;color:#555555;font-size:15px;line-height:1.7;">
      Hi <strong>${nameSafe}</strong>,<br/>
      ${
        isShowroom
          ? 'Thank you for booking a showroom visit with Ambassador Commercial Kitchen Equipment. Our team will review your preferred branch and date, then confirm your appointment within 24 hours.'
          : 'Thank you for contacting Ambassador Commercial Kitchen Equipment. Our team has received your message and will get back to you within 24 hours.'
      }
    </p>
    <p style="margin:0;color:#555555;font-size:14px;line-height:1.7;">
      For urgent enquiries, call us at <strong>0333-1166925</strong> or email
      <a href="mailto:${inbox}" style="color:#0F4C69;">${inbox}</a>.
    </p>
  `;

  await transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to: payload.email,
    subject: 'We received your message — Ambassador Commercial Kitchen Equipment',
    html: baseTemplate('Message Received', body),
  });
}

export interface OrderConfirmationEmailPayload {
  customerName: string;
  customerEmail: string;
  orderNumber: string;
  paymentId?: string;
  paidAt?: string;
  items: Array<{
    productName: string;
    quantity: number;
    price: number;
    total: number;
  }>;
  subtotal: number;
  deliveryCharges: number;
  totalAmount: number;
  shippingAddress: {
    street: string;
    city: string;
    country?: string;
  };
  deliveryNotes?: string;
  paymentMethod?: string;
}

export type NewOrderAdminEmailPayload = OrderConfirmationEmailPayload & {
  customerPhone?: string;
  dbOrderId?: string;
  mnpConsignmentNumber?: string;
  mnpBookingError?: string;
};

function formatMoneyPkr(amount: number): string {
  return `PKR ${Number(amount || 0).toLocaleString('en-PK')}`;
}

function formatOrderEmailDate(iso?: string): string {
  if (!iso) return new Date().toLocaleDateString('en-PK', { day: 'numeric', month: 'long', year: 'numeric' });
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return new Date().toLocaleDateString('en-PK', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  return date.toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildOrderConfirmationPlainText(payload: OrderConfirmationEmailPayload): string {
  const shippingCharges = Number(payload.deliveryCharges ?? 0);
  const shippingLine = shippingCharges === 0 ? 'FREE' : formatMoneyPkr(shippingCharges);
  const addressLine = [
    payload.shippingAddress.street,
    payload.shippingAddress.city,
    payload.shippingAddress.country ?? 'Pakistan',
  ]
    .filter(Boolean)
    .join(', ');

  const itemLines = payload.items
    .map(
      (item) =>
        `- ${item.productName} x${item.quantity} — ${formatMoneyPkr(item.total)}`
    )
    .join('\n');

  return [
    `Hi ${payload.customerName.trim() || 'Customer'},`,
    '',
    'Thank you for your order with Ambassador Commercial Kitchen Equipment.',
    '',
    `Order Number: ${payload.orderNumber}`,
    `Order Date: ${formatOrderEmailDate(payload.paidAt)}`,
    `Payment Reference: ${payload.paymentId?.trim() || '—'}`,
    `Payment Method: ${payload.paymentMethod?.trim() || 'Online'}`,
    '',
    'Items:',
    itemLines || '- (none listed)',
    '',
    `Subtotal: ${formatMoneyPkr(payload.subtotal)}`,
    `Shipping: ${shippingLine}`,
    `Total Paid: ${formatMoneyPkr(payload.totalAmount)}`,
    '',
    `Shipping Address: ${addressLine}`,
    payload.deliveryNotes?.trim() ? `Delivery Notes: ${payload.deliveryNotes.trim()}` : '',
    '',
    'Track your order in your account orders page.',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Order confirmation email after successful checkout. */
export async function sendOrderConfirmationEmail(
  payload: OrderConfirmationEmailPayload
): Promise<EmailSendResult> {
  const to = payload.customerEmail.trim().toLowerCase();
  if (!to) {
    return { ok: false, error: 'Customer email is empty.' };
  }

  const attemptSend = async (): Promise<{ messageId: string; response?: string }> => {
    const transporter = getTransporter();
    const fromName = process.env.SMTP_FROM_NAME ?? 'Ambassador Commercial Kitchen Equipment';
    const fromEmail = process.env.SMTP_USER!.trim();
    const siteUrl =
      process.env.NEXT_PUBLIC_APP_URL ??
      process.env.NEXT_PUBLIC_BASE_URL ??
      'http://localhost:3000';

    const nameSafe = escapeHtmlForEmail(payload.customerName.trim() || 'Customer');
    const orderSafe = escapeHtmlForEmail(payload.orderNumber);
    const paymentRefSafe = escapeHtmlForEmail(payload.paymentId?.trim() || '—');
    const addressLine = escapeHtmlForEmail(
      [payload.shippingAddress.street, payload.shippingAddress.city, payload.shippingAddress.country ?? 'Pakistan']
        .filter(Boolean)
        .join(', ')
    );
    const notesSafe = payload.deliveryNotes?.trim()
      ? escapeHtmlForEmail(payload.deliveryNotes).replace(/\n/g, '<br/>')
      : '';
    const shippingCharges = Number(payload.deliveryCharges ?? 0);
    const shippingLine =
      shippingCharges === 0 ? 'FREE' : formatMoneyPkr(shippingCharges);

    const itemRows = payload.items
      .map(
        (item) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #eee;color:#333;">${escapeHtmlForEmail(item.productName)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #eee;color:#333;text-align:center;">${item.quantity}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #eee;color:#333;text-align:right;">${formatMoneyPkr(item.price)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #eee;color:#333;text-align:right;">${formatMoneyPkr(item.total)}</td>
      </tr>`
      )
      .join('');

    const body = `
    <h2 style="margin:0 0 8px;color:#1a1a1a;font-size:22px;font-weight:700;">
      Order Placed Successfully
    </h2>
    <p style="margin:0 0 20px;color:#555555;font-size:15px;line-height:1.7;">
      Hi <strong>${nameSafe}</strong>,<br/>
      Thank you for your order with Ambassador Commercial Kitchen Equipment. We have received your payment
      and your order is now being processed.
    </p>

    <div style="background:#f0f7fa;border-left:4px solid #0F4C69;border-radius:8px;padding:16px 20px;margin:0 0 24px;">
      <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#0F4C69;text-transform:uppercase;letter-spacing:0.5px;">
        Order Details
      </p>
      <p style="margin:0 0 4px;font-size:14px;color:#333;"><strong>Order Number:</strong> ${orderSafe}</p>
      <p style="margin:0 0 4px;font-size:14px;color:#333;"><strong>Order Date:</strong> ${formatOrderEmailDate(payload.paidAt)}</p>
      <p style="margin:0 0 4px;font-size:14px;color:#333;"><strong>Payment Reference:</strong> ${paymentRefSafe}</p>
      <p style="margin:0;font-size:14px;color:#333;"><strong>Payment Method:</strong> ${escapeHtmlForEmail(payload.paymentMethod?.trim() || 'Online')}</p>
    </div>

    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px;margin:0 0 16px;">
      <thead>
        <tr style="background:#f9fafb;">
          <th style="padding:10px 8px;text-align:left;color:#666;font-size:12px;text-transform:uppercase;">Product</th>
          <th style="padding:10px 8px;text-align:center;color:#666;font-size:12px;text-transform:uppercase;">Qty</th>
          <th style="padding:10px 8px;text-align:right;color:#666;font-size:12px;text-transform:uppercase;">Price</th>
          <th style="padding:10px 8px;text-align:right;color:#666;font-size:12px;text-transform:uppercase;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemRows || '<tr><td colspan="4" style="padding:12px;color:#666;">No items listed</td></tr>'}
      </tbody>
    </table>

    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px;margin:0 0 24px;">
      <tr>
        <td style="padding:6px 0;color:#555;">Product Subtotal</td>
        <td style="padding:6px 0;color:#333;text-align:right;">${formatMoneyPkr(payload.subtotal)}</td>
      </tr>
      <tr>
        <td style="padding:6px 0;color:#555;">Shipping Charges</td>
        <td style="padding:6px 0;color:#333;text-align:right;">${shippingLine}</td>
      </tr>
      <tr>
        <td style="padding:10px 0 0;color:#1a1a1a;font-weight:700;border-top:1px solid #eee;">Total Paid</td>
        <td style="padding:10px 0 0;color:#E36630;font-weight:700;text-align:right;border-top:1px solid #eee;">${formatMoneyPkr(payload.totalAmount)}</td>
      </tr>
    </table>

    <p style="margin:0 0 8px;font-size:14px;color:#333;"><strong>Shipping Address:</strong> ${addressLine}</p>
    ${notesSafe ? `<p style="margin:0 0 20px;font-size:14px;color:#333;"><strong>Delivery Notes:</strong> ${notesSafe}</p>` : '<div style="margin-bottom:20px;"></div>'}

    <div style="background:#fff8f1;border:1px solid #fde6d6;border-radius:8px;padding:16px 20px;margin:0 0 24px;">
      <p style="margin:0;font-size:14px;color:#7a4b2a;line-height:1.7;">
        Your payment includes product subtotal and standard shipping charges.
        Our team will contact you within <strong>24 hours</strong> to confirm your delivery schedule
        and any installation requirements.
      </p>
    </div>

    <div style="margin:28px 0;text-align:center;">
      <a href="${siteUrl}/orders"
        style="display:inline-block;background:#E36630;color:#ffffff;text-decoration:none;
               font-size:15px;font-weight:600;padding:14px 36px;border-radius:8px;
               letter-spacing:0.3px;">
        Track Your Order
      </a>
    </div>

    <p style="margin:0;color:#555555;font-size:14px;line-height:1.7;">
      Questions? Call <strong>0333-1166925</strong> or email
      <a href="mailto:${getPublicDisplayEmail()}" style="color:#0F4C69;">${getPublicDisplayEmail()}</a>.
    </p>
  `;

    const subject = `Order Confirmation ${payload.orderNumber} — Ambassador Commercial Kitchen Equipment`;
    const text = buildOrderConfirmationPlainText(payload);

    const info = await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to,
      replyTo: fromEmail,
      subject,
      text,
      html: baseTemplate('Order Confirmation', body),
    });

    return {
      messageId: info.messageId,
      response: typeof info.response === 'string' ? info.response : undefined,
    };
  };

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const result = await attemptSend();
      return { ok: true, messageId: result.messageId, response: result.response };
    } catch (err) {
      resetTransporter();
      const message = err instanceof Error ? err.message : String(err);
      if (attempt === 2) {
        console.error('[sendOrderConfirmationEmail] failed', {
          to,
          orderNumber: payload.orderNumber,
          error: message,
        });
        return { ok: false, error: message };
      }
    }
  }

  return { ok: false, error: 'Unknown SMTP error' };
}

/** Alert store staff when a paid order is placed. No-op if SMTP or notifications are disabled. */
export async function sendNewOrderAdminNotificationEmail(
  payload: NewOrderAdminEmailPayload,
): Promise<EmailSendResult> {
  if (!isOrderAdminNotificationEnabled()) {
    return { ok: false, error: 'Order admin notifications are disabled or SMTP is not configured.' };
  }

  const inbox = getOrderNotificationInboxEmail();
  if (!inbox) {
    return { ok: false, error: 'Order notification inbox is not configured.' };
  }

  const siteUrl =
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_BASE_URL ??
    'https://ambassador.pk';
  const adminOrdersUrl = `${siteUrl.replace(/\/+$/, '')}/orders-management?orderNumber=${encodeURIComponent(payload.orderNumber)}`;

  const attemptSend = async (): Promise<{ messageId: string }> => {
    const transporter = getTransporter();
    const fromName = process.env.SMTP_FROM_NAME ?? 'Ambassador Commercial Kitchen Equipment';
    const fromEmail = process.env.SMTP_USER!.trim();

    const orderSafe = escapeHtmlForEmail(payload.orderNumber);
    const nameSafe = escapeHtmlForEmail(payload.customerName.trim() || 'Customer');
    const emailSafe = escapeHtmlForEmail(payload.customerEmail.trim() || '—');
    const phoneSafe = escapeHtmlForEmail(payload.customerPhone?.trim() || '—');
    const paymentSafe = escapeHtmlForEmail(payload.paymentMethod?.trim() || 'Online');
    const mnpCn = payload.mnpConsignmentNumber?.trim();
    const mnpLine = mnpCn
      ? `<p style="margin:8px 0 0;font-size:14px;color:#166534;"><strong>M&amp;P booked:</strong> ${escapeHtmlForEmail(mnpCn)}</p>`
      : payload.mnpBookingError?.trim()
        ? `<p style="margin:8px 0 0;font-size:14px;color:#b45309;"><strong>M&amp;P auto-book:</strong> ${escapeHtmlForEmail(payload.mnpBookingError)} — book manually in the portal if needed.</p>`
        : `<p style="margin:8px 0 0;font-size:14px;color:#555;">M&amp;P: pending auto-book or manual link in admin.</p>`;

    const itemLines = payload.items
      .map(
        (item) =>
          `• ${item.productName} × ${item.quantity} — ${formatMoneyPkr(item.total)}`,
      )
      .join('\n');

    const itemRows = payload.items
      .map(
        (item) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #eee;">${escapeHtmlForEmail(item.productName)}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:center;">${item.quantity}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">${formatMoneyPkr(item.total)}</td>
      </tr>`,
      )
      .join('');

    const body = `
    <h2 style="margin:0 0 8px;color:#1a1a1a;font-size:22px;font-weight:700;">New order received</h2>
    <p style="margin:0 0 20px;color:#555;font-size:15px;line-height:1.7;">
      A customer completed checkout. Payment is <strong>paid</strong>. Please process the order and arrange M&amp;P shipment if not already booked.
    </p>

    <div style="background:#f0f7fa;border-left:4px solid #0F4C69;border-radius:8px;padding:16px 20px;margin:0 0 20px;">
      <p style="margin:0 0 4px;font-size:14px;"><strong>Order:</strong> ${orderSafe}</p>
      <p style="margin:0 0 4px;font-size:14px;"><strong>Total:</strong> ${formatMoneyPkr(payload.totalAmount)}</p>
      <p style="margin:0 0 4px;font-size:14px;"><strong>Payment:</strong> ${paymentSafe}</p>
      <p style="margin:0;font-size:14px;"><strong>Date:</strong> ${formatOrderEmailDate(payload.paidAt)}</p>
      ${mnpLine}
    </div>

    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px;margin:0 0 16px;">
      <thead><tr style="background:#f9fafb;">
        <th style="padding:8px;text-align:left;">Product</th>
        <th style="padding:8px;text-align:center;">Qty</th>
        <th style="padding:8px;text-align:right;">Line total</th>
      </tr></thead>
      <tbody>${itemRows}</tbody>
    </table>

    <p style="margin:0 0 8px;font-size:14px;"><strong>Customer:</strong> ${nameSafe}</p>
    <p style="margin:0 0 8px;font-size:14px;"><strong>Email:</strong> <a href="mailto:${emailSafe}">${emailSafe}</a></p>
    <p style="margin:0 0 20px;font-size:14px;"><strong>Phone:</strong> ${phoneSafe}</p>

    <div style="margin:24px 0;text-align:center;">
      <a href="${adminOrdersUrl}" style="display:inline-block;background:#0F4C69;color:#fff;text-decoration:none;font-size:15px;font-weight:600;padding:14px 32px;border-radius:8px;">
        Open in admin
      </a>
    </div>
  `;

    const subject = `New order ${payload.orderNumber} — ${formatMoneyPkr(payload.totalAmount)}`;
    const text = [
      'New paid order on Ambassador website',
      '',
      `Order: ${payload.orderNumber}`,
      `Total: ${formatMoneyPkr(payload.totalAmount)}`,
      `Customer: ${payload.customerName}`,
      `Email: ${payload.customerEmail}`,
      `Phone: ${payload.customerPhone ?? '—'}`,
      '',
      'Items:',
      itemLines,
      '',
      mnpCn ? `M&P CN: ${mnpCn}` : payload.mnpBookingError ? `M&P note: ${payload.mnpBookingError}` : '',
      '',
      `Admin: ${adminOrdersUrl}`,
    ]
      .filter(Boolean)
      .join('\n');

    const info = await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: inbox,
      replyTo: payload.customerEmail?.trim() || fromEmail,
      subject,
      text,
      html: baseTemplate('New Order', body),
    });

    return { messageId: info.messageId };
  };

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const result = await attemptSend();
      return { ok: true, messageId: result.messageId };
    } catch (err) {
      resetTransporter();
      const message = err instanceof Error ? err.message : String(err);
      if (attempt === 2) {
        console.error('[sendNewOrderAdminNotificationEmail] failed', {
          inbox,
          orderNumber: payload.orderNumber,
          error: message,
        });
        return { ok: false, error: message };
      }
    }
  }

  return { ok: false, error: 'Unknown SMTP error' };
}

/** Thank-you note after submitting a review. Does not throw if SMTP fails. */
export async function sendReviewThankYouEmail(
  to: string,
  opts: {
    reviewerName: string;
    productName: string;
    rating: number;
    moderationStatus: 'pending' | 'published';
  }
): Promise<void> {
  try {
    const transporter = getTransporter();
    const fromName = process.env.SMTP_FROM_NAME ?? 'Ambassador Commercial Kitchen Equipment';
    const fromEmail = process.env.SMTP_USER!;

    const nameSafe = escapeHtmlForEmail(opts.reviewerName.trim() || 'there');
    const productSafe = escapeHtmlForEmail(opts.productName.trim() || 'the product');
    const ratingRounded = Math.min(5, Math.max(1, Math.round(Number(opts.rating))));

    const moderationLine =
      opts.moderationStatus === 'published'
        ? 'Your review is now visible on the product page.'
        : 'Thanks for submitting your review — it may take a short time to appear once our team checks it for quality and authenticity.';

    const body = `
    <h2 style="margin:0 0 8px;color:#1a1a1a;font-size:22px;font-weight:700;">
      Thank You for Your Review
    </h2>
    <p style="margin:0 0 20px;color:#555555;font-size:15px;line-height:1.7;">
      Hi <strong>${nameSafe}</strong>,<br/>
      We appreciate you taking the time to rate <strong>${productSafe}</strong>
      (${ratingRounded} out of 5 stars).
    </p>

    <p style="margin:0 0 20px;color:#555555;font-size:15px;line-height:1.7;">
      ${moderationLine}
    </p>

    <p style="margin:0;color:#999999;font-size:13px;">
      — Ambassador Commercial Kitchen Equipment
    </p>
  `;

    await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to,
      subject: 'Thank you for your review — Ambassador Commercial Kitchen Equipment',
      html: baseTemplate('Thank You for Your Review', body),
    });
  } catch (err) {
    console.warn('[sendReviewThankYouEmail]', err);
  }
}

export interface JobApplicationPayload {
  jobId: string;
  jobSlug: string;
  jobTitle: string;
  jobDepartment: string;
  jobLocation: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  experience?: string;
  linkedIn?: string;
  resumeUrl?: string;
  resumeFileName: string;
}

export type JobApplicationResumeAttachment = {
  filename: string;
  content: Buffer;
  contentType: string;
};

/** Notify HR inbox about a job application. No-op when SMTP is not configured. */
export async function sendJobApplicationInquiryEmail(
  payload: JobApplicationPayload,
  resume?: JobApplicationResumeAttachment,
): Promise<void> {
  if (!isSmtpConfigured()) {
    console.warn('[sendJobApplicationInquiryEmail] SMTP not configured; skipping HR email.');
    return;
  }
  const transporter = getTransporter();
  const fromName = process.env.SMTP_FROM_NAME ?? 'Ambassador Commercial Kitchen Equipment';
  const fromEmail = process.env.SMTP_USER!;
  const inbox = getContactInboxEmail();

  const nameSafe = escapeHtmlForEmail(payload.name);
  const emailSafe = escapeHtmlForEmail(payload.email);
  const phoneSafe = escapeHtmlForEmail(payload.phone);
  const citySafe = escapeHtmlForEmail(payload.city);
  const jobTitleSafe = escapeHtmlForEmail(payload.jobTitle);
  const deptSafe = escapeHtmlForEmail(payload.jobDepartment);
  const locationSafe = escapeHtmlForEmail(payload.jobLocation);
  const experienceSafe = escapeHtmlForEmail(payload.experience || '—');
  const linkedInSafe = payload.linkedIn
    ? `<a href="${escapeHtmlForEmail(payload.linkedIn)}" style="color:#0F4C69;">${escapeHtmlForEmail(payload.linkedIn)}</a>`
    : '—';
  const resumeNameSafe = escapeHtmlForEmail(payload.resumeFileName);
  const resumeLinkSafe = payload.resumeUrl
    ? `<a href="${escapeHtmlForEmail(payload.resumeUrl)}" style="color:#0F4C69;">Download resume</a>`
    : resume
      ? `${resumeNameSafe} (attached to this email)`
      : '—';

  const body = `
    <h2 style="margin:0 0 8px;color:#1a1a1a;font-size:22px;font-weight:700;">
      New Job Application
    </h2>
    <p style="margin:0 0 20px;color:#555555;font-size:15px;line-height:1.7;">
      A candidate applied for <strong>${jobTitleSafe}</strong> via the careers page.
    </p>

    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px;color:#333;">
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #eee;font-weight:600;width:140px;">Position</td>
        <td style="padding:10px 0;border-bottom:1px solid #eee;">${jobTitleSafe}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #eee;font-weight:600;">Department</td>
        <td style="padding:10px 0;border-bottom:1px solid #eee;">${deptSafe}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #eee;font-weight:600;">Job Location</td>
        <td style="padding:10px 0;border-bottom:1px solid #eee;">${locationSafe}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #eee;font-weight:600;">Applicant</td>
        <td style="padding:10px 0;border-bottom:1px solid #eee;">${nameSafe}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #eee;font-weight:600;">Email</td>
        <td style="padding:10px 0;border-bottom:1px solid #eee;">
          <a href="mailto:${emailSafe}" style="color:#0F4C69;">${emailSafe}</a>
        </td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #eee;font-weight:600;">Phone</td>
        <td style="padding:10px 0;border-bottom:1px solid #eee;">${phoneSafe}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #eee;font-weight:600;">City</td>
        <td style="padding:10px 0;border-bottom:1px solid #eee;">${citySafe}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #eee;font-weight:600;">Experience</td>
        <td style="padding:10px 0;border-bottom:1px solid #eee;">${experienceSafe}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #eee;font-weight:600;">LinkedIn</td>
        <td style="padding:10px 0;border-bottom:1px solid #eee;">${linkedInSafe}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;font-weight:600;vertical-align:top;">Resume / CV</td>
        <td style="padding:10px 0;line-height:1.7;">${resumeLinkSafe}</td>
      </tr>
    </table>
  `;

  await transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to: inbox,
    replyTo: payload.email,
    subject: `Job Application: ${payload.jobTitle} — ${payload.name}`,
    html: baseTemplate('New Job Application', body),
    attachments: resume
      ? [
          {
            filename: resume.filename,
            content: resume.content,
            contentType: resume.contentType,
          },
        ]
      : undefined,
  });
}

/** Auto-reply confirming receipt of job application. No-op when SMTP is not configured. */
export async function sendJobApplicationConfirmationEmail(payload: JobApplicationPayload): Promise<void> {
  if (!isSmtpConfigured()) return;
  const transporter = getTransporter();
  const fromName = process.env.SMTP_FROM_NAME ?? 'Ambassador Commercial Kitchen Equipment';
  const fromEmail = process.env.SMTP_USER!;
  const inbox = getContactInboxEmail();
  const nameSafe = escapeHtmlForEmail(payload.name);
  const jobTitleSafe = escapeHtmlForEmail(payload.jobTitle);

  const body = `
    <h2 style="margin:0 0 8px;color:#1a1a1a;font-size:22px;font-weight:700;">
      Application Received
    </h2>
    <p style="margin:0 0 20px;color:#555555;font-size:15px;line-height:1.7;">
      Hi <strong>${nameSafe}</strong>,<br/>
      Thank you for applying for <strong>${jobTitleSafe}</strong> at Ambassador Commercial Kitchen Equipment.
      Our HR team has received your application and will review it shortly.
    </p>
    <p style="margin:0;color:#555555;font-size:14px;line-height:1.7;">
      For urgent enquiries, call us at <strong>0333-1166925</strong> or email
      <a href="mailto:${inbox}" style="color:#0F4C69;">${inbox}</a>.
    </p>
  `;

  await transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to: payload.email,
    subject: `Application received — ${payload.jobTitle} | Ambassador`,
    html: baseTemplate('Application Received', body),
  });
}
