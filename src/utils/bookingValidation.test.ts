import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateBookingPayload,
  escapeHtml,
  stripHeaderNewlines,
  extractEmailAddress,
  resolveSenderAddress,
  ALLOWED_TIME_SLOTS,
} from './bookingValidation';

const FIXED_TODAY = new Date('2026-12-08T10:00:00Z');

test('validateBookingPayload accepts valid future viewing request', () => {
  const result = validateBookingPayload(
    {
      fullName: 'Ananya Reddy',
      email: 'ananya.reddy@example.com',
      phone: '+91 98480 22334',
      preferredDate: '2026-12-15',
      timeSlot: ALLOWED_TIME_SLOTS[1],
      floorNumber: 12,
      unitId: 'L12-A',
      unitTitle: '3 Bed Corner Residence',
      message: 'Interested in private sunset tour.',
    },
    FIXED_TODAY
  );

  assert.equal(result.valid, true);
  assert.equal(Object.keys(result.errors).length, 0);
  assert.equal(result.sanitized?.email, 'ananya.reddy@example.com');
  assert.equal(result.sanitized?.floorNumber, 12);
});

test('validateBookingPayload rejects missing fields, invalid email, bad phone, and past dates', () => {
  const result = validateBookingPayload(
    {
      fullName: 'A',
      email: 'not-an-email',
      phone: '123',
      preferredDate: '2026-12-01',
      timeSlot: '99:00 PM',
      floorNumber: 25,
      unitId: '',
      unitTitle: '',
    },
    FIXED_TODAY
  );

  assert.equal(result.valid, false);
  assert.ok(result.errors.fullName);
  assert.ok(result.errors.email);
  assert.ok(result.errors.phone);
  assert.ok(result.errors.preferredDate);
  assert.ok(result.errors.timeSlot);
  assert.ok(result.errors.floorNumber);
  assert.ok(result.errors.unitId);
});

test('escapeHtml neutralizes script tags and quotes for email HTML safety', () => {
  const unsafe = `<script>alert("xss")</script> & 'test'`;
  const escaped = escapeHtml(unsafe);
  assert.equal(escaped, '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;');
});

test('stripHeaderNewlines removes CRLF sequences', () => {
  assert.equal(stripHeaderNewlines("Name\r\nBcc: attacker@evil.com"), 'Name Bcc: attacker@evil.com');
});

test('extractEmailAddress handles quotes, display names, and non-email SMTP usernames', () => {
  assert.equal(extractEmailAddress('"sales@aurelia.com"'), 'sales@aurelia.com');
  assert.equal(extractEmailAddress('Aurelia (Sales) <Sales@Aurelia.com>'), 'sales@aurelia.com');
  assert.equal(extractEmailAddress('resend'), '');
  assert.equal(
    resolveSenderAddress({
      smtpUser: 'resend',
      salesReceiver: '"concierge@aurelia.com"',
    }),
    'concierge@aurelia.com'
  );
  assert.equal(
    resolveSenderAddress({
      smtpFrom: 'Aurelia Desk <noreply@aurelia.com>',
      smtpUser: 'resend',
      salesReceiver: 'concierge@aurelia.com',
    }),
    'noreply@aurelia.com'
  );
});
