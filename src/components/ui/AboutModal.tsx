import React, { useState } from 'react';
import { Building2, Calendar, MapPin, X } from 'lucide-react';
import { BRAND_INFO } from '../../data/residences';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  onOpenBooking: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ open, onClose, onOpenBooking }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-white/14 bg-[#0A0B0E] shadow-2xl">
        {/* Editorial Architectural Banner */}
        <div className="relative h-52 sm:h-64 w-full shrink-0 overflow-hidden bg-[#12141A]">
          {!imgFailed ? (
            <img
              src={BRAND_INFO.aboutImageUrl}
              alt="Aurelia Residences twin obsidian glass and champagne gold towers at twilight"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#161922] via-[#0A0B0E] to-[#262015]">
              <Building2 className="h-12 w-12 text-[#D4AF37]/60" aria-hidden="true" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0B0E] via-[#0A0B0E]/40 to-transparent" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close about Aurelia Residences"
            className="absolute top-4 right-4 rounded-md border border-white/15 bg-[#0A0B0E]/85 p-2 text-[#F5F5F0] hover:border-[#D4AF37] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="absolute bottom-4 left-6 right-6">
            <p className="font-mono text-[11px] text-[#D4AF37]">{BRAND_INFO.developer}</p>
            <h2 id="about-modal-title" className="mt-1 font-serif text-3xl font-medium text-[#F5F5F0]">
              {BRAND_INFO.name}
            </h2>
          </div>
        </div>

        {/* Content */}
        <div className="aurelia-scroll overflow-y-auto p-6 space-y-6">
          <p className="text-sm leading-relaxed text-[#F5F5F0]/88">
            Conceived as a sculptural glass landmark in Hyderabad&apos;s Financial District, Aurelia
            Residences pairs twin asymmetric obsidian-and-champagne towers (18 and 14 levels) linked
            by an elevated Level 10 infinity pool sky-bridge. Each residence features 11.5-foot
            clear floor-to-ceiling acoustic glazing, book-matched Italian Statuario marble, and
            private elevator foyers.
          </p>

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-y border-white/10 py-4 text-xs">
            <div>
              <dt className="text-[#B8B5AD]">Tower A / Tower B</dt>
              <dd className="mt-1 font-mono text-sm font-medium text-[#F5F5F0] tabular-nums">
                {BRAND_INFO.towerAFloors} &amp; {BRAND_INFO.towerBFloors} Levels
              </dd>
            </div>
            <div>
              <dt className="text-[#B8B5AD]">Infinity Sky-Bridge</dt>
              <dd className="mt-1 font-mono text-sm font-medium text-[#D4AF37] tabular-nums">
                Level {String(BRAND_INFO.skybridgeLevel).padStart(2, '0')}
              </dd>
            </div>
            <div>
              <dt className="text-[#B8B5AD]">Total Collection</dt>
              <dd className="mt-1 font-mono text-sm font-medium text-[#F5F5F0] tabular-nums">
                {BRAND_INFO.totalResidences} Residences
              </dd>
            </div>
            <div>
              <dt className="text-[#B8B5AD]">Handover Target</dt>
              <dd className="mt-1 font-mono text-sm font-medium text-[#F5F5F0] tabular-nums">
                {BRAND_INFO.completionQuarter}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 text-xs text-[#B8B5AD]">
              <p className="flex items-center gap-1.5 text-[#F5F5F0]">
                <MapPin className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
                <span>{BRAND_INFO.location}</span>
              </p>
              <p className="font-mono text-[11px] tabular-nums">RERA: {BRAND_INFO.reraNumber}</p>
            </div>

            <button
              type="button"
              onClick={onOpenBooking}
              className="flex items-center gap-2 rounded-md bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0A0B0E] transition-colors hover:bg-[#E5C96B] cursor-pointer"
            >
              <Calendar className="h-4 w-4" aria-hidden="true" />
              <span>Arrange a Private Tour</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
