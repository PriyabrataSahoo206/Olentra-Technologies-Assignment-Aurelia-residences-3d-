import React from 'react';
import { ArrowLeft, Moon, Sun, Sunset } from 'lucide-react';
import { LightingMode } from '../../data/residences';
import { AppViewState } from '../../utils/stateMachine';

interface NavbarProps {
  view: AppViewState;
  lightingMode: LightingMode;
  selectedFloor: number | null;
  onChangeLighting: (mode: LightingMode) => void;
  onGoBack: () => void;
  onReturnHero: () => void;
  onOpenAbout: () => void;
  onOpenBooking: () => void;
}

const LIGHTING_OPTIONS: { mode: LightingMode; label: string; icon: React.ReactNode }[] = [
  { mode: 'day', label: 'Day', icon: <Sun className="h-3.5 w-3.5" aria-hidden="true" /> },
  { mode: 'sunset', label: 'Sunset', icon: <Sunset className="h-3.5 w-3.5" aria-hidden="true" /> },
  { mode: 'night', label: 'Night', icon: <Moon className="h-3.5 w-3.5" aria-hidden="true" /> },
];

export const Navbar: React.FC<NavbarProps> = ({
  view,
  lightingMode,
  selectedFloor,
  onChangeLighting,
  onGoBack,
  onReturnHero,
  onOpenAbout,
  onOpenBooking,
}) => {
  const backLabel =
    view === 'TOUR_360'
      ? 'Back to Floor Plan'
      : view === 'APARTMENT_PLAN'
        ? 'Back to Floor Plate'
        : 'Back to Towers';

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-[#0A0B0E]/92">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-7">
        {/* Zone 1: Brand Wordmark + contextual Back control */}
        <div className="flex items-center gap-4 min-w-0">
          {view !== 'HERO' && (
            <button
              type="button"
              onClick={onGoBack}
              className="flex items-center gap-1.5 rounded-md border border-white/15 bg-[#12141A] px-3 py-1.5 text-xs font-medium text-[#F5F5F0] transition-colors hover:border-[#D4AF37]/60 hover:text-[#D4AF37] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{backLabel}</span>
              <span className="sm:hidden">Back</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReturnHero}
            className="font-serif text-sm sm:text-xl font-semibold tracking-[0.08em] sm:tracking-[0.14em] text-[#F5F5F0] transition-colors hover:text-[#D4AF37] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="sm:hidden">AURELIA</span>
            <span className="hidden sm:inline">AURELIA RESIDENCES</span>
          </button>
        </div>

        {/* Zone 2: Navigation & Lighting Mode Switcher */}
        <div className="flex items-center gap-5 lg:gap-7">
          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#B8B5AD]" aria-label="Primary Navigation">
            <button
              type="button"
              onClick={onReturnHero}
              className="transition-colors hover:text-[#F5F5F0] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Architecture
            </button>
            <button
              type="button"
              onClick={onOpenAbout}
              className="transition-colors hover:text-[#F5F5F0] whitespace-nowrap shrink-0 cursor-pointer"
            >
              About
            </button>
            <button
              type="button"
              onClick={onOpenBooking}
              className="transition-colors hover:text-[#F5F5F0] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Contact
            </button>
          </nav>

          {view === 'HERO' && (
            <div
              role="group"
              aria-label="Scene Lighting Mode"
              className="hidden sm:flex items-center gap-1 rounded-md border border-white/12 bg-[#12141A] p-1 shrink-0"
            >
              {LIGHTING_OPTIONS.map(({ mode, label, icon }) => {
                const active = lightingMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeLighting(mode)}
                    className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#D4AF37] text-[#0A0B0E] font-semibold'
                        : 'text-[#B8B5AD] hover:text-[#F5F5F0]'
                    }`}
                  >
                    {icon}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {view !== 'HERO' && selectedFloor !== null && (
            <span className="hidden lg:inline font-mono text-xs text-[#D4AF37] tabular-nums whitespace-nowrap shrink-0">
              Level {String(selectedFloor).padStart(2, '0')} ·{' '}
              {view === 'FLOOR_VIEW'
                ? 'Floor Plate'
                : view === 'APARTMENT_PLAN'
                  ? 'Architectural Plan'
                  : '360° Interior Tour'}
            </span>
          )}
        </div>

        {/* Zone 3: Primary CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAbout}
            className="md:hidden rounded-md border border-white/15 px-2.5 py-2 text-xs text-[#F5F5F0] hover:border-[#D4AF37]/50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            About
          </button>
          <button
            type="button"
            onClick={onOpenBooking}
            className="rounded-md bg-[#D4AF37] px-3.5 sm:px-4 py-2 text-xs font-semibold text-[#0A0B0E] transition-colors hover:bg-[#E5C96B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Book a Viewing
          </button>
        </div>
      </div>
    </header>
  );
};
