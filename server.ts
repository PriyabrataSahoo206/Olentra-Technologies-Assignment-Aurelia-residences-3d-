import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import nodemailer from 'nodemailer';
import { createServer as createViteServer } from 'vite';
import {
  BookingPayload,
  cleanEnvValue,
  escapeHtml,
  extractEmailAddress,
  resolveSenderAddress,
  validateBookingPayload,
} from './src/utils/bookingValidation';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const SMTP_HOST = cleanEnvValue(process.env.SMTP_HOST) || 'smtp.gmail.com';
const SMTP_PORT = Number(cleanEnvValue(process.env.SMTP_PORT) || 465);
const SMTP_USER = cleanEnvValue(process.env.SMTP_USER);
const SMTP_PASS = cleanEnvValue(process.env.SMTP_PASS);
const SMTP_FROM = cleanEnvValue(process.env.SMTP_FROM);
const SALES_RECEIVER_EMAIL =
  extractEmailAddress(process.env.SALES_RECEIVER_EMAIL) || extractEmailAddress(SMTP_USER);
const SENDER_EMAIL = resolveSenderAddress({
  smtpFrom: SMTP_FROM,
  smtpUser: SMTP_USER,
  salesReceiver: SALES_RECEIVER_EMAIL,
});

const smtpConfigured = Boolean(SMTP_USER && SMTP_PASS && SALES_RECEIVER_EMAIL && SENDER_EMAIL);

const transporter = smtpConfigured
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    })
  : null;

function buildSalesEmailHtml(booking: BookingPayload, reference: string): string {
  const safeName = escapeHtml(booking.fullName);
  const safeEmail = escapeHtml(booking.email);
  const safePhone = escapeHtml(booking.phone);
  const safeDate = escapeHtml(booking.preferredDate);
  const safeSlot = escapeHtml(booking.timeSlot);
  const safeUnit = escapeHtml(
    `Level ${String(booking.floorNumber).padStart(2, '0')} · ${booking.unitId} (${booking.unitTitle})`
  );
  const safeMessage = booking.message
    ? escapeHtml(booking.message).replace(/\n/g, '<br />')
    : '<em>No additional notes provided.</em>';

  return `
    <div style="background:#0A0B0E;color:#F5F5F0;font-family:'Plus Jakarta Sans',Helvetica,Arial,sans-serif;padding:32px;">
      <div style="max-width:600px;margin:0 auto;border:1px solid rgba(212,175,55,0.35);background:#12141A;padding:28px;">
        <p style="margin:0;color:#D4AF37;font-size:11px;letter-spacing:2px;text-transform:uppercase;">Vanguard Private Sales Desk</p>
        <h1 style="margin:8px 0 0;font-family:Georgia,serif;font-weight:500;font-size:26px;color:#F5F5F0;">New Private Viewing Request</h1>
        <p style="margin:8px 0 24px;color:#B8B5AD;font-size:13px;">Booking Reference: <strong style="color:#D4AF37;">${escapeHtml(reference)}</strong></p>

        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <tr><td style="padding:8px 0;color:#B8B5AD;border-bottom:1px solid rgba(255,255,255,0.08);">Client Name</td><td style="padding:8px 0;color:#F5F5F0;border-bottom:1px solid rgba(255,255,255,0.08);text-align:right;">${safeName}</td></tr>
          <tr><td style="padding:8px 0;color:#B8B5AD;border-bottom:1px solid rgba(255,255,255,0.08);">Email</td><td style="padding:8px 0;color:#F5F5F0;border-bottom:1px solid rgba(255,255,255,0.08);text-align:right;">${safeEmail}</td></tr>
          <tr><td style="padding:8px 0;color:#B8B5AD;border-bottom:1px solid rgba(255,255,255,0.08);">Phone</td><td style="padding:8px 0;color:#F5F5F0;border-bottom:1px solid rgba(255,255,255,0.08);text-align:right;">${safePhone}</td></tr>
          <tr><td style="padding:8px 0;color:#B8B5AD;border-bottom:1px solid rgba(255,255,255,0.08);">Residence</td><td style="padding:8px 0;color:#D4AF37;border-bottom:1px solid rgba(255,255,255,0.08);text-align:right;">${safeUnit}</td></tr>
          <tr><td style="padding:8px 0;color:#B8B5AD;border-bottom:1px solid rgba(255,255,255,0.08);">Preferred Slot</td><td style="padding:8px 0;color:#F5F5F0;border-bottom:1px solid rgba(255,255,255,0.08);text-align:right;">${safeDate} at ${safeSlot}</td></tr>
        </table>

        <div style="margin-top:20px;padding:14px;background:#0A0B0E;border:1px solid rgba(255,255,255,0.08);">
          <p style="margin:0 0 6px;color:#D4AF37;font-size:11px;text-transform:uppercase;">Client Notes</p>
          <p style="margin:0;color:#F5F5F0;font-size:13px;line-height:1.6;">${safeMessage}</p>
        </div>
      </div>
    </div>
  `;
}

function buildVisitorConfirmationHtml(booking: BookingPayload, reference: string): string {
  const safeName = escapeHtml(booking.fullName);
  const safeDate = escapeHtml(booking.preferredDate);
  const safeSlot = escapeHtml(booking.timeSlot);
  const safeUnit = escapeHtml(
    `Level ${String(booking.floorNumber).padStart(2, '0')} · ${booking.unitId} (${booking.unitTitle})`
  );

  return `
    <div style="background:#0A0B0E;color:#F5F5F0;font-family:'Plus Jakarta Sans',Helvetica,Arial,sans-serif;padding:32px;">
      <div style="max-width:600px;margin:0 auto;border:1px solid rgba(212,175,55,0.4);background:#12141A;padding:32px;">
        <p style="margin:0;color:#D4AF37;font-size:11px;letter-spacing:2px;text-transform:uppercase;">Aurelia Residences · Hyderabad</p>
        <h1 style="margin:10px 0 0;font-family:Georgia,serif;font-weight:500;font-size:28px;color:#F5F5F0;">Your Private Viewing Is Reserved</h1>
        <p style="margin:16px 0;color:#D9D6CE;font-size:14px;line-height:1.65;">
          Dear ${safeName},<br /><br />
          Thank you for your interest in <strong>Aurelia Residences</strong> by Vanguard Architectural Developments.
          Our Senior Residence Advisor has received your private viewing request and will prepare a bespoke architectural tour for your arrival.
        </p>

        <div style="margin:24px 0;padding:18px;background:#0A0B0E;border:1px solid rgba(212,175,55,0.28);">
          <p style="margin:0 0 8px;color:#D4AF37;font-size:12px;">Reference: <strong>${escapeHtml(reference)}</strong></p>
          <p style="margin:0 0 6px;color:#F5F5F0;font-size:13px;"><strong>Residence:</strong> ${safeUnit}</p>
          <p style="margin:0 0 6px;color:#F5F5F0;font-size:13px;"><strong>Date &amp; Time:</strong> ${safeDate} · ${safeSlot}</p>
          <p style="margin:0;color:#B8B5AD;font-size:12px;">Private Sales Gallery, Jubilee Hills – Financial District Corridor, Hyderabad</p>
        </div>

        <p style="margin:0;color:#B8B5AD;font-size:12px;line-height:1.6;">
          Warm regards,<br />
          <strong style="color:#F5F5F0;">Vanguard Private Client Concierge</strong>
        </p>
      </div>
    </div>
  `;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  // Scoped CORS for API endpoints (locked to configured FRONTEND_URL / APP_URL)
  const allowedOrigins = new Set(
    [
      process.env.FRONTEND_URL,
      process.env.APP_URL,
      'http://localhost:3000',
      'http://127.0.0.1:3000',
    ].filter((v): v is string => Boolean(v))
  );

  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Accept');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Health check routes
  const healthHandler: express.RequestHandler = (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'aurelia-residences-api',
      smtpConfigured,
      timestamp: new Date().toISOString(),
    });
  };
  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  // Real SMTP Viewing Booking Route
  app.post('/api/bookings', async (req, res) => {
    const validation = validateBookingPayload(req.body);
    if (!validation.valid || !validation.sanitized) {
      res.status(400).json({
        error: 'Please correct the highlighted fields before submitting.',
        errors: validation.errors,
      });
      return;
    }

    if (!transporter || !smtpConfigured) {
      res.status(503).json({
        error:
          'SMTP mail relay is not configured on this server. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SALES_RECEIVER_EMAIL in your environment variables to send live Gmail confirmations.',
      });
      return;
    }

    const booking = validation.sanitized;
    const bookingReference = `AUR-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    try {
      const salesMail = await transporter.sendMail({
        from: {
          name: 'Aurelia Residences Portal',
          address: SENDER_EMAIL,
        },
        to: SALES_RECEIVER_EMAIL,
        replyTo: booking.email,
        subject: `Private Viewing ${bookingReference} - Level ${String(booking.floorNumber).padStart(2, '0')} ${booking.unitId}`,
        html: buildSalesEmailHtml(booking, bookingReference),
      });

      const visitorMail = await transporter.sendMail({
        from: {
          name: 'Aurelia Residences Concierge',
          address: SENDER_EMAIL,
        },
        to: booking.email,
        subject: `Aurelia Residences Private Viewing Confirmed - ${bookingReference}`,
        html: buildVisitorConfirmationHtml(booking, bookingReference),
      });

      res.status(201).json({
        status: 'confirmed',
        bookingReference,
        salesMessageId: salesMail.messageId,
        visitorMessageId: visitorMail.messageId,
      });
    } catch (err) {
      console.error('[SMTP Dispatch Error]', err instanceof Error ? err.message : err);
      res.status(502).json({
        error:
          'SMTP relay rejected the email dispatch. Verify your Gmail App Password and SMTP host configuration.',
      });
    }
  });

  if (transporter) {
    transporter
      .verify()
      .then(() => console.log('[SMTP] Transporter verified and ready.'))
      .catch((err) => console.warn('[SMTP] Verification warning:', err instanceof Error ? err.message : err));
  } else {
    console.log('[SMTP] Credentials not set in environment; /api/bookings will return HTTP 503 until configured.');
  }

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aurelia Residences server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
