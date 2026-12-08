export const ALLOWED_TIME_SLOTS = [
  '10:00 AM IST',
  '11:30 AM IST',
  '02:00 PM IST',
  '04:00 PM IST',
  '05:30 PM IST',
] as const;

export type TimeSlot = (typeof ALLOWED_TIME_SLOTS)[number];

export interface BookingPayload {
  fullName: string;
  email: string;
  phone: string;
  preferredDate: string;
  timeSlot: string;
  floorNumber: number;
  unitId: string;
  unitTitle: string;
  message?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  sanitized?: BookingPayload;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^\+?[0-9\s\-()]{8,20}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Strip CR/LF to prevent SMTP header injection */
export function stripHeaderNewlines(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

/** Trim whitespace and strip accidental wrapping single/double quotes from env vars */
export function cleanEnvValue(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Extracts a clean RFC 5322 email address from raw strings like:
 * - "user@gmail.com"
 * - Aurelia <user@gmail.com>
 * - "Aurelia" <user@gmail.com>
 * Returns an empty string if no valid email address is present (e.g., SMTP_USER="resend").
 */
export function extractEmailAddress(raw: string | undefined): string {
  const cleaned = stripHeaderNewlines(cleanEnvValue(raw));
  if (!cleaned) return '';

  const angleMatch = cleaned.match(/<([^<>]+)>/);
  const candidate = cleanEnvValue(angleMatch ? angleMatch[1] : cleaned).toLowerCase();
  return EMAIL_REGEX.test(candidate) ? candidate : '';
}

/** Resolves a guaranteed valid sender email address across SMTP_FROM, SMTP_USER, and SALES_RECEIVER_EMAIL */
export function resolveSenderAddress(opts: {
  smtpFrom?: string;
  smtpUser?: string;
  salesReceiver?: string;
}): string {
  return (
    extractEmailAddress(opts.smtpFrom) ||
    extractEmailAddress(opts.smtpUser) ||
    extractEmailAddress(opts.salesReceiver)
  );
}

/** Escape HTML entities for safe email template interpolation */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Returns today's local date in YYYY-MM-DD format */
export function getTodayIsoDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Returns tomorrow's date in YYYY-MM-DD format for default min selectable future date */
export function getTomorrowIsoDate(now: Date = new Date()): string {
  const tomorrow = new Date(now.getTime());
  tomorrow.setDate(tomorrow.getDate() + 1);
  return getTodayIsoDate(tomorrow);
}

export function validateBookingPayload(
  input: Partial<BookingPayload> | null | undefined,
  referenceDate: Date = new Date()
): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { form: 'Invalid booking payload.' } };
  }

  const fullName = stripHeaderNewlines(String(input.fullName ?? ''));
  const email = stripHeaderNewlines(String(input.email ?? '')).toLowerCase();
  const phone = stripHeaderNewlines(String(input.phone ?? ''));
  const preferredDate = stripHeaderNewlines(String(input.preferredDate ?? ''));
  const timeSlot = stripHeaderNewlines(String(input.timeSlot ?? ''));
  const floorNumber = Number(input.floorNumber);
  const unitId = stripHeaderNewlines(String(input.unitId ?? ''));
  const unitTitle = stripHeaderNewlines(String(input.unitTitle ?? ''));
  const message = String(input.message ?? '').trim().slice(0, 1200);

  if (fullName.length < 2 || fullName.length > 100) {
    errors.fullName = 'Please enter your full name (2–100 characters).';
  }

  if (!EMAIL_REGEX.test(email) || email.length > 160) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!PHONE_REGEX.test(phone)) {
    errors.phone = 'Please enter a valid phone number including country code (e.g. +91 98480 12345).';
  }

  if (!ISO_DATE_REGEX.test(preferredDate)) {
    errors.preferredDate = 'Please select a valid preferred viewing date.';
  } else {
    const todayIso = getTodayIsoDate(referenceDate);
    if (preferredDate < todayIso) {
      errors.preferredDate = 'Preferred viewing date must be today or a future date.';
    }
  }

  if (!ALLOWED_TIME_SLOTS.includes(timeSlot as TimeSlot)) {
    errors.timeSlot = 'Please select an available private viewing time slot.';
  }

  if (!Number.isInteger(floorNumber) || floorNumber < 1 || floorNumber > 18) {
    errors.floorNumber = 'Selected floor must be between Level 01 and Level 18.';
  }

  if (unitId.length < 2 || unitId.length > 32) {
    errors.unitId = 'Please select a residence unit.';
  }

  if (unitTitle.length < 2 || unitTitle.length > 120) {
    errors.unitTitle = 'Residence description is required.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    sanitized: {
      fullName,
      email,
      phone,
      preferredDate,
      timeSlot,
      floorNumber,
      unitId,
      unitTitle,
      message,
    },
  };
}
