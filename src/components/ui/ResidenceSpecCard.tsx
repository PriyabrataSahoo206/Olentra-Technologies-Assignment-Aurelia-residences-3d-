import React from 'react';
import { ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import { FloorSpec, UnitSpec } from '../../data/residences';

interface ResidenceSpecCardProps {
  floor: FloorSpec;
  activeUnit: UnitSpec;
  onSelectUnit: (unitId: string) => void;
  onInspectPlan: (unitId: string) => void;
}

export const ResidenceSpecCard: React.FC<ResidenceSpecCardProps> = ({
  floor,
  activeUnit,
  onSelectUnit,
  onInspectPlan,
}) => {
  const isAvailable = activeUnit.status === 'Available';

  return (
    <aside
      aria-label="Residence Specification"
      className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:right-6 sm:bottom-6 z-30 sm:w-[370px] rounded-lg border border-white/14 bg-[#0A0B0E]/95 p-5 shadow-2xl"
    >
      {/* Unit Switcher Tabs */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
        <span className="font-mono text-[11px] text-[#B8B5AD] tabular-nums">
          {floor.label} · {floor.tier}
        </span>
        <div className="flex items-center gap-1" role="tablist" aria-label="Floor Residences">
          {floor.units.map((u) => {
            const active = u.id === activeUnit.id;
            return (
              <button
                key={u.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectUnit(u.id)}
                className={`h-7 w-7 rounded font-mono text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D4AF37] text-[#0A0B0E]'
                    : 'bg-[#181B22] text-[#B8B5AD] hover:text-[#F5F5F0]'
                }`}
              >
                {u.code}
              </button>
            );
          })}
        </div>
      </div>

      {/* Header & Real-time Availability */}
      <div className="mt-3.5 flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-[#D4AF37]">Residence {activeUnit.id}</p>
          <h2 className="mt-0.5 font-serif text-2xl font-medium text-[#F5F5F0] leading-tight">
            {activeUnit.title}
          </h2>
          <p className="mt-1 text-xs text-[#B8B5AD]">{activeUnit.subtitle}</p>
        </div>

        <div
          className={`flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
            isAvailable ? 'text-emerald-400' : 'text-amber-400'
          }`}
        >
          {isAvailable ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{activeUnit.status}</span>
        </div>
      </div>

      {/* Architectural Spec Grid */}
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-y border-white/10 py-3.5 text-xs">
        <div>
          <dt className="text-[#B8B5AD]">Total Area</dt>
          <dd className="mt-0.5 font-mono text-sm font-medium text-[#F5F5F0] tabular-nums">
            {activeUnit.totalAreaSqFt.toLocaleString()} sq. ft.
          </dd>
        </div>
        <div>
          <dt className="text-[#B8B5AD]">Indicative Guide</dt>
          <dd className="mt-0.5 font-mono text-sm font-medium text-[#D4AF37] tabular-nums">
            {activeUnit.priceCrore}
          </dd>
        </div>
        <div>
          <dt className="text-[#B8B5AD]">Bedrooms &amp; Baths</dt>
          <dd className="mt-0.5 font-mono text-sm text-[#F5F5F0] tabular-nums">
            {activeUnit.bedrooms} Bed · {activeUnit.bathrooms} Bath
          </dd>
        </div>
        <div>
          <dt className="text-[#B8B5AD]">Balconies</dt>
          <dd className="mt-0.5 text-sm text-[#F5F5F0]">{activeUnit.balconies}</dd>
        </div>
      </dl>

      {/* Primary Action */}
      <button
        type="button"
        onClick={() => onInspectPlan(activeUnit.id)}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-md bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0A0B0E] transition-colors hover:bg-[#E5C96B] cursor-pointer"
      >
        <span>Open Detailed Floor Plan</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </aside>
  );
};
