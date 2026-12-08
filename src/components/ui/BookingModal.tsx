import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Mail, X } from 'lucide-react';
import { FLOORS, getFloorByLevel, getUnitById } from '../../data/residences';
import {
  ALLOWED_TIME_SLOTS,
  getTodayIsoDate,
  validateBookingPayload,
} from '../../utils/bookingValidation';

interface BookingModalProps {
  open: boolean;
  initialFloor: number | null;
  initialUnitId: string | null;
  onClose: () => void;
}

interface BookingSuccessReceipt {
  bookingReference: string;
  salesMessageId: string;
  visitorMessageId: string;
  preferredDate: string;
  timeSlot: string;
  unitSummary: string;
  recipientEmail: string;
}

const env = import.meta.env as Record<string, string | undefined>;
const API_BASE = (env.VITE_API_URL || env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

export const BookingModal: React.FC<BookingModalProps> = ({
  open,
  initialFloor,
  initialUnitId,
  onClose,
}) => {
  // All fields start completely empty — genuine user input is always required
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('');
  const [selectedTower, setSelectedTower] = useState('');
  const [floorNumberStr, setFloorNumberStr] = useState('');
  const [unitId, setUnitId] = useState('');
  const [message, setMessage] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<BookingSuccessReceipt | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialFloor !== null) {
      const fObj = getFloorByLevel(initialFloor);
      const uObj = initialUnitId ? getUnitById(initialFloor, initialUnitId) : fObj.units[0];
      const inferredTower =
        initialFloor <= 14 && (uObj.code === 'B' || uObj.code === 'D') ? 'Tower B' : 'Tower A';
      setSelectedTower(inferredTower);
      setFloorNumberStr(String(initialFloor));
      setUnitId(uObj.id);
    } else {
      setSelectedTower('');
      setFloorNumberStr('');
      setUnitId('');
    }
    setFieldErrors({});
    setServerError(null);
  }, [open, initialFloor, initialUnitId]);

  if (!open) return null;

  const availableFloors =
    selectedTower === 'Tower B' ? FLOORS.filter((f) => f.level <= 14) : FLOORS;
  const parsedFloor = floorNumberStr ? Number(floorNumberStr) : null;
  const currentFloor = parsedFloor ? getFloorByLevel(parsedFloor) : null;
  const currentUnit =
    parsedFloor && unitId ? getUnitById(parsedFloor, unitId) : null;

  const handleTowerChange = (nextTower: string) => {
    setSelectedTower(nextTower);
    if (nextTower === 'Tower B' && parsedFloor && parsedFloor > 14) {
      setFloorNumberStr('');
      setUnitId('');
    }
  };

  const handleFloorChange = (nextFloorStr: string) => {
    setFloorNumberStr(nextFloorStr);
    if (!nextFloorStr) {
      setUnitId('');
      return;
    }
    const nextFloor = Number(nextFloorStr);
    const nextFloorObj = getFloorByLevel(nextFloor);
    setUnitId(nextFloorObj.units[0].id);
    if (!selectedTower) {
      setSelectedTower(nextFloor > 14 ? 'Tower A' : 'Tower A');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const payload = {
      fullName,
      email,
      phone,
      preferredDate,
      timeSlot,
      floorNumber: parsedFloor ?? 0,
      unitId: currentUnit?.id ?? '',
      unitTitle: currentUnit
        ? `${selectedTower ? `${selectedTower} · ` : ''}${currentUnit.title}`
        : '',
      message,
    };

    const validation = validateBookingPayload(payload);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const response = await fetch(`${API_BASE}/api/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(validation.sanitized),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (data.errors && typeof data.errors === 'object') {
          setFieldErrors(data.errors);
        }
        setServerError(
          data.error ||
            data.message ||
            `Unable to process booking request (HTTP ${response.status}).`
        );
        return;
      }

      setReceipt({
        bookingReference: data.bookingReference,
        salesMessageId: data.salesMessageId,
        visitorMessageId: data.visitorMessageId,
        preferredDate: validation.sanitized!.preferredDate,
        timeSlot: validation.sanitized!.timeSlot,
        unitSummary: `${selectedTower ? `${selectedTower} · ` : ''}Level ${String(
          validation.sanitized!.floorNumber
        ).padStart(2, '0')} · ${validation.sanitized!.unitId} (${currentUnit?.title ?? validation.sanitized!.unitTitle})`,
        recipientEmail: validation.sanitized!.email,
      });
    } catch {
      setServerError(
        'Network error reaching the booking API service. Verify the backend server is running and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-white/14 bg-[#0A0B0E] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 px-6 py-5">
          <div>
            <p className="font-mono text-[11px] text-[#D4AF37]">
              Private Sales Gallery · Financial District, Hyderabad
            </p>
            <h2 id="booking-modal-title" className="mt-1 font-serif text-2xl font-medium text-[#F5F5F0]">
              Schedule a Private Viewing
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking form"
            className="rounded-md p-2 text-[#B8B5AD] hover:bg-white/10 hover:text-[#F5F5F0] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="aurelia-scroll flex-1 overflow-y-auto px-6 py-5">
          {receipt ? (
            <div
              className="space-y-5 rounded-lg border border-emerald-500/35 bg-[#12141A] p-5"
              data-testid="booking-receipt"
            >
              <div className="flex items-center gap-3 text-emerald-400">
                <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="font-serif text-2xl font-medium text-[#F5F5F0]">
                    Viewing Request Confirmed
                  </h3>
                  <p className="text-xs text-[#B8B5AD]">
                    Confirmation email dispatched to {receipt.recipientEmail}
                  </p>
                </div>
              </div>

              <dl className="space-y-2.5 border-y border-white/10 py-4 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-[#B8B5AD]">Booking Reference</dt>
                  <dd className="font-mono font-semibold text-[#D4AF37]">
                    {receipt.bookingReference}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#B8B5AD]">Residence</dt>
                  <dd className="text-right text-[#F5F5F0]">{receipt.unitSummary}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#B8B5AD]">Appointment</dt>
                  <dd className="font-mono text-[#F5F5F0] tabular-nums">
                    {receipt.preferredDate} · {receipt.timeSlot}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#B8B5AD]">SMTP Sales Receipt ID</dt>
                  <dd className="font-mono text-[11px] text-[#B8B5AD] truncate max-w-[230px]">
                    {receipt.salesMessageId}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#B8B5AD]">SMTP Visitor Receipt ID</dt>
                  <dd className="font-mono text-[11px] text-[#B8B5AD] truncate max-w-[230px]">
                    {receipt.visitorMessageId}
                  </dd>
                </div>
              </dl>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setReceipt(null);
                    setFullName('');
                    setEmail('');
                    setPhone('');
                    setPreferredDate('');
                    setTimeSlot('');
                    setMessage('');
                  }}
                  className="flex-1 rounded-md border border-white/15 px-4 py-2.5 text-xs font-medium text-[#F5F5F0] hover:border-[#D4AF37]/50 cursor-pointer"
                >
                  Book Another Viewing
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-md bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0A0B0E] hover:bg-[#E5C96B] cursor-pointer"
                >
                  Return to Showcase
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {serverError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-md border border-amber-500/40 bg-amber-950/35 p-3.5 text-xs text-amber-200"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" aria-hidden="true" />
                  <span className="leading-relaxed">{serverError}</span>
                </div>
              )}

              <div>
                <label htmlFor="booking-fullname" className="block text-xs font-medium text-[#F5F5F0]">
                  Full Name *
                </label>
                <input
                  id="booking-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="mt-1.5 w-full rounded-md border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-[#F5F5F0] placeholder:text-[#B8B5AD]/45 focus:border-[#D4AF37] focus:outline-none"
                />
                {fieldErrors.fullName && (
                  <p className="mt-1 text-xs text-red-400">{fieldErrors.fullName}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="booking-email" className="block text-xs font-medium text-[#F5F5F0]">
                    Email Address *
                  </label>
                  <input
                    id="booking-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="mt-1.5 w-full rounded-md border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-[#F5F5F0] placeholder:text-[#B8B5AD]/45 focus:border-[#D4AF37] focus:outline-none"
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-xs text-red-400">{fieldErrors.email}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="booking-phone" className="block text-xs font-medium text-[#F5F5F0]">
                    Phone Number *
                  </label>
                  <input
                    id="booking-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98480 12345"
                    className="mt-1.5 w-full rounded-md border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-[#F5F5F0] placeholder:text-[#B8B5AD]/45 focus:border-[#D4AF37] focus:outline-none"
                  />
                  {fieldErrors.phone && (
                    <p className="mt-1 text-xs text-red-400">{fieldErrors.phone}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="booking-date" className="block text-xs font-medium text-[#F5F5F0]">
                    Preferred Viewing Date *
                  </label>
                  <input
                    id="booking-date"
                    type="date"
                    required
                    min={getTodayIsoDate()}
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-[#F5F5F0] focus:border-[#D4AF37] focus:outline-none tabular-nums"
                  />
                  {fieldErrors.preferredDate && (
                    <p className="mt-1 text-xs text-red-400">{fieldErrors.preferredDate}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="booking-slot" className="block text-xs font-medium text-[#F5F5F0]">
                    Preferred Time Slot *
                  </label>
                  <select
                    id="booking-slot"
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-[#F5F5F0] focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="">Select time slot...</option>
                    {ALLOWED_TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.timeSlot && (
                    <p className="mt-1 text-xs text-red-400">{fieldErrors.timeSlot}</p>
                  )}
                </div>
              </div>

              {/* Selected Tower / Floor / Unit */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="booking-tower" className="block text-xs font-medium text-[#F5F5F0]">
                    Tower
                  </label>
                  <select
                    id="booking-tower"
                    value={selectedTower}
                    onChange={(e) => handleTowerChange(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-white/15 bg-[#12141A] px-3 py-2.5 text-sm text-[#F5F5F0] focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="">Select...</option>
                    <option value="Tower A">Tower A (18F)</option>
                    <option value="Tower B">Tower B (14F)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="booking-floor" className="block text-xs font-medium text-[#F5F5F0]">
                    Floor *
                  </label>
                  <select
                    id="booking-floor"
                    value={floorNumberStr}
                    onChange={(e) => handleFloorChange(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-white/15 bg-[#12141A] px-3 py-2.5 text-sm text-[#F5F5F0] focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="">Select floor...</option>
                    {availableFloors.map((f) => (
                      <option key={f.level} value={f.level}>
                        {f.label} — {f.tier}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.floorNumber && (
                    <p className="mt-1 text-xs text-red-400">{fieldErrors.floorNumber}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="booking-unit" className="block text-xs font-medium text-[#F5F5F0]">
                    Unit *
                  </label>
                  <select
                    id="booking-unit"
                    value={unitId}
                    disabled={!currentFloor}
                    onChange={(e) => setUnitId(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-white/15 bg-[#12141A] px-3 py-2.5 text-sm text-[#F5F5F0] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
                  >
                    <option value="">Select unit...</option>
                    {currentFloor?.units.map((u) => (
                      <option key={u.id} value={u.id}>
                        Unit {u.code} — {u.title}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.unitId && (
                    <p className="mt-1 text-xs text-red-400">{fieldErrors.unitId}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="booking-message" className="block text-xs font-medium text-[#F5F5F0]">
                  Message
                </label>
                <textarea
                  id="booking-message"
                  rows={3}
                  maxLength={1200}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Optional bespoke viewing preferences or architectural inquiries..."
                  className="mt-1.5 w-full rounded-md border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-[#F5F5F0] placeholder:text-[#B8B5AD]/45 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#D4AF37] px-5 py-3 text-xs font-semibold text-[#0A0B0E] transition-colors hover:bg-[#E5C96B] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Dispatching Private Viewing Request...</span>
                    </>
                  ) : (
                    <>
                      <Mail className="h-4 w-4" aria-hidden="true" />
                      <span>Confirm Private Viewing</span>
                    </>
                  )}
                </button>
                <p className="mt-2.5 text-[11px] leading-relaxed text-[#B8B5AD]">
                  Requests are transmitted directly to the Vanguard Private Client Desk with an instant automated email confirmation.
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
