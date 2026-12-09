import crypto from 'node:crypto';
import { Elysia, t } from 'elysia';
import { cors } from '@elysiajs/cors';
import nodemailer from 'nodemailer';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function cleanEnvValue(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function stripHeaderNewlines(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function extractEmailAddress(raw: string | undefined): string {
  const cleaned = stripHeaderNewlines(cleanEnvValue(raw));
  if (!cleaned) return '';
  const angleMatch = cleaned.match(/<([^<>]+)>/);
  const candidate = cleanEnvValue(angleMatch ? angleMatch[1] : cleaned).toLowerCase();
  return EMAIL_REGEX.test(candidate) ? candidate : '';
}

const PORT = Number(process.env.PORT || 4000);
const RAW_FRONTEND_URL = cleanEnvValue(process.env.FRONTEND_URL || process.env.Frontend_URL);
const ALLOWED_ORIGINS = RAW_FRONTEND_URL
  ? RAW_FRONTEND_URL.split(',')
      .map((u) => u.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  : [];

const SMTP_HOST = cleanEnvValue(process.env.SMTP_HOST) || 'smtp.sendgrid.net';
const SMTP_PORT = Number(cleanEnvValue(process.env.SMTP_PORT) || 587);
const SMTP_USER = cleanEnvValue(process.env.SMTP_USER);
const SMTP_PASS = cleanEnvValue(process.env.SMTP_PASS);
const SMTP_FROM = cleanEnvValue(process.env.SMTP_FROM || process.env.SMTP_FORM);
const SALES_RECEIVER_EMAIL =
  extractEmailAddress(process.env.SALES_RECEIVER_EMAIL) || extractEmailAddress(SMTP_USER);
const SENDER_EMAIL =
  extractEmailAddress(SMTP_FROM) || extractEmailAddress(SMTP_USER) || SALES_RECEIVER_EMAIL;

const ALLOWED_TIME_SLOTS = [
  '10:00 AM IST',
  '11:30 AM IST',
  '02:00 PM IST',
  '04:00 PM IST',
  '05:30 PM IST',
];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const isSendGridApi = SMTP_PASS.startsWith('SG.');
const smtpConfigured = Boolean(
  SMTP_PASS && SALES_RECEIVER_EMAIL && SENDER_EMAIL && (isSendGridApi || SMTP_USER)
);

const transporter =
  smtpConfigured && !isSendGridApi
    ? nodemailer.createTransport({
        host: SMTP_HOST,
        port: SMTP_PORT,
        secure: SMTP_PORT === 465,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
        auth: {
          user: SMTP_USER,
          pass: SMTP_PASS,
        },
      })
    : null;

if (isSendGridApi) {
  console.log('[Mail] Using SendGrid HTTPS API (port 443) for email delivery.');
} else if (transporter) {
  transporter
    .verify()
    .then(() => console.log(`[SMTP] Verified connection to ${SMTP_HOST}:${SMTP_PORT}`))
    .catch((err) => console.error('[SMTP] Transporter verification failed:', err));
} else {
  console.warn('[Mail] Missing SMTP_PASS / sender / receiver env variables.');
}

async function dispatchEmail(opts: {
  fromName: string;
  to: string;
  replyTo?: string;
  subject: string;
  html: string;
}): Promise<string> {
  if (isSendGridApi) {
    const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${SMTP_PASS}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: opts.to }] }],
        from: { email: SENDER_EMAIL, name: opts.fromName },
        ...(opts.replyTo ? { reply_to: { email: opts.replyTo } } : {}),
        subject: opts.subject,
        content: [{ type: 'text/html', value: opts.html }],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`SendGrid API (${response.status}): ${errorText}`);
    }

    return response.headers.get('x-message-id') || `sg-${Date.now()}`;
  }

  if (!transporter) {
    throw new Error('SMTP transporter is not configured.');
  }

  const info = await transporter.sendMail({
    from: {
      name: opts.fromName,
      address: SENDER_EMAIL,
    },
    to: opts.to,
    replyTo: opts.replyTo,
    subject: opts.subject,
    html: opts.html,
  });

  return info.messageId;
}

const bookingSchema = t.Object({
  fullName: t.String({ minLength: 2, maxLength: 100 }),
  email: t.String({ format: 'email', maxLength: 160 }),
  phone: t.String({ pattern: '^\\+?[0-9\\s\\-()]{8,20}$' }),
  preferredDate: t.String({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' }),
  timeSlot: t.String({ minLength: 4, maxLength: 32 }),
  floorNumber: t.Integer({ minimum: 1, maximum: 18 }),
  unitId: t.String({ minLength: 2, maxLength: 32 }),
  unitTitle: t.String({ minLength: 2, maxLength: 120 }),
  message: t.Optional(t.String({ maxLength: 1200 })),
});

const app = new Elysia()
  .use(
    cors({
      origin: (request) => {
        const origin = request.headers.get('origin');
        if (!origin) return true;
        const normalizedOrigin = origin.replace(/\/+$/, '');
        if (ALLOWED_ORIGINS.length === 0 || ALLOWED_ORIGINS.includes('*')) return true;
        return (
          ALLOWED_ORIGINS.includes(normalizedOrigin) ||
          normalizedOrigin.endsWith('.vercel.app') ||
          normalizedOrigin.startsWith('http://localhost:') ||
          normalizedOrigin.startsWith('http://127.0.0.1:')
        );
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Accept'],
    })
  )
  .get('/', () => ({
    status: 'ok',
    service: 'aurelia-residences-elysia-api',
    endpoints: ['/health', '/api/bookings'],
  }))
  .get('/health', () => ({
    status: 'ok',
    service: 'aurelia-residences-elysia-api',
    smtpConfigured,
    deliveryMode: isSendGridApi ? 'sendgrid-https' : 'smtp',
    allowedOrigins: ALLOWED_ORIGINS.length ? ALLOWED_ORIGINS : ['*'],
    timestamp: new Date().toISOString(),
  }))
  .post(
    '/api/bookings',
    async ({ body, set }) => {
      if (body.preferredDate < getTodayIsoDate()) {
        set.status = 400;
        return {
          error: 'Preferred viewing date must be today or a future date.',
          errors: { preferredDate: 'Preferred viewing date must be today or a future date.' },
        };
      }

      if (!ALLOWED_TIME_SLOTS.includes(body.timeSlot)) {
        set.status = 400;
        return {
          error: 'Invalid viewing time slot selected.',
          errors: { timeSlot: 'Please select an available private viewing time slot.' },
        };
      }

      if (!smtpConfigured) {
        set.status = 503;
        return {
          error:
            'Mail service is not configured. Provide SMTP_PASS, SMTP_FROM, and SALES_RECEIVER_EMAIL.',
        };
      }

      const fullName = stripHeaderNewlines(body.fullName);
      const email = stripHeaderNewlines(body.email).toLowerCase();
      const phone = stripHeaderNewlines(body.phone);
      const unitId = stripHeaderNewlines(body.unitId);
      const unitTitle = stripHeaderNewlines(body.unitTitle);
      const message = (body.message ?? '').trim();

      const bookingReference = `AUR-${Date.now().toString(36).toUpperCase()}-${crypto
        .randomBytes(2)
        .toString('hex')
        .toUpperCase()}`;

      const unitSummary = `Level ${String(body.floorNumber).padStart(2, '0')} · ${unitId} (${unitTitle})`;

      try {
        const [salesMessageId, visitorMessageId] = await Promise.all([
          dispatchEmail({
            fromName: 'Aurelia Residences Portal',
            to: SALES_RECEIVER_EMAIL,
            replyTo: email,
            subject: `Private Viewing ${bookingReference} - ${unitSummary}`,
            html: `
              <div style="background:#0A0B0E;color:#F5F5F0;font-family:Helvetica,Arial,sans-serif;padding:28px;">
                <div style="max-width:600px;margin:0 auto;border:1px solid rgba(212,175,55,0.4);background:#12141A;padding:28px;">
                  <p style="margin:0;color:#D4AF37;font-size:11px;letter-spacing:2px;text-transform:uppercase;">Vanguard Private Sales Desk</p>
                  <h1 style="margin:8px 0 16px;font-family:Georgia,serif;color:#F5F5F0;">New Private Viewing Request</h1>
                  <p style="color:#B8B5AD;font-size:13px;">Reference: <strong style="color:#D4AF37;">${escapeHtml(bookingReference)}</strong></p>
                  <p style="color:#F5F5F0;font-size:13px;"><strong>Client:</strong> ${escapeHtml(fullName)} (${escapeHtml(email)} · ${escapeHtml(phone)})</p>
                  <p style="color:#F5F5F0;font-size:13px;"><strong>Residence:</strong> ${escapeHtml(unitSummary)}</p>
                  <p style="color:#F5F5F0;font-size:13px;"><strong>Appointment:</strong> ${escapeHtml(body.preferredDate)} · ${escapeHtml(body.timeSlot)}</p>
                  <p style="color:#D9D6CE;font-size:13px;"><strong>Notes:</strong> ${message ? escapeHtml(message).replace(/\n/g, '<br/>') : 'None'}</p>
                </div>
              </div>
            `,
          }),
          dispatchEmail({
            fromName: 'Aurelia Residences Concierge',
            to: email,
            subject: `Aurelia Residences Private Viewing Confirmed - ${bookingReference}`,
            html: `
              <div style="background:#0A0B0E;color:#F5F5F0;font-family:Helvetica,Arial,sans-serif;padding:28px;">
                <div style="max-width:600px;margin:0 auto;border:1px solid rgba(212,175,55,0.4);background:#12141A;padding:28px;">
                  <p style="margin:0;color:#D4AF37;font-size:11px;letter-spacing:2px;text-transform:uppercase;">Aurelia Residences · Hyderabad</p>
                  <h1 style="margin:8px 0 16px;font-family:Georgia,serif;color:#F5F5F0;">Your Private Viewing Is Reserved</h1>
                  <p style="color:#D9D6CE;font-size:14px;line-height:1.6;">
                    Dear ${escapeHtml(fullName)}, thank you for requesting a private architectural tour of
                    <strong>${escapeHtml(unitSummary)}</strong> on <strong>${escapeHtml(body.preferredDate)}</strong> at <strong>${escapeHtml(body.timeSlot)}</strong>.
                  </p>
                  <p style="color:#D4AF37;font-size:13px;">Booking Reference: <strong>${escapeHtml(bookingReference)}</strong></p>
                </div>
              </div>
            `,
          }),
        ]);

        set.status = 201;
        return {
          status: 'confirmed',
          bookingReference,
          salesMessageId,
          visitorMessageId,
        };
      } catch (err) {
        console.error('[Mail Dispatch Error]', err);
        set.status = 502;
        return {
          error:
            err instanceof Error
              ? err.message
              : 'Mail server failed to dispatch confirmation emails.',
        };
      }
    },
    { body: bookingSchema }
  )
  .listen({
    port: PORT,
    hostname: '0.0.0.0',
  });

console.log(`Aurelia Residences Elysia API listening on http://0.0.0.0:${app.server?.port}`);
