import React, { useState } from 'react';
import { ChevronRight, Layers, X } from 'lucide-react';
import { FLOORS, FloorSpec } from '../../data/residences';

interface LevelSelectorDrawerProps {
  hoveredFloor: number | null;
  selectedFloor: number | null;
  onHoverFloor: (level: number | null) => void;
  onSelectFloor: (level: number) => void;
  onClearSelection: () => void;
  onOpenFloorView: (level: number) => void;
}

const DESCENDING_FLOORS: FloorSpec[] = [...FLOORS].reverse();

export const LevelSelectorDrawer: React.FC<LevelSelectorDrawerProps> = ({
  hoveredFloor,
  selectedFloor,
  onHoverFloor,
  onSelectFloor,
  onClearSelection,
  onOpenFloorView,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const selectedSpec = selectedFloor ? FLOORS.find((f) => f.level === selectedFloor) ?? null : null;

  const listContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div>
          <h2 className="font-serif text-lg font-medium text-[#F5F5F0]">Level Directory</h2>
          <p className="text-[11px] text-[#B8B5AD] tabular-nums">18 Levels · Tower A &amp; B</p>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close level directory"
          className="md:hidden rounded-md p-1.5 text-[#B8B5AD] hover:bg-white/10 hover:text-[#F5F5F0] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div
        className="aurelia-scroll flex-1 overflow-y-auto px-2 py-2 space-y-0.5"
        role="listbox"
        aria-label="Select building floor level"
      >
        {DESCENDING_FLOORS.map((floor) => {
          const isSelected = selectedFloor === floor.level;
          const isHovered = hoveredFloor === floor.level;
          return (
            <button
              key={floor.level}
              type="button"
              role="option"
              aria-selected={isSelected}
              onMouseEnter={() => onHoverFloor(floor.level)}
              onMouseLeave={() => onHoverFloor(null)}
              onClick={() => {
                onSelectFloor(floor.level);
                setMobileOpen(false);
              }}
              className={`group flex w-full items-center justify-between rounded-md px-3 py-2 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#D4AF37] text-[#0A0B0E]'
                  : isHovered
                    ? 'bg-[#D4AF37]/18 text-[#F5F5F0]'
                    : 'text-[#F5F5F0]/80 hover:bg-white/6 hover:text-[#F5F5F0]'
              }`}
            >
              <div className="flex items-baseline gap-2.5 min-w-0">
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    isSelected ? 'text-[#0A0B0E]' : 'text-[#D4AF37]'
                  }`}
                >
                  {String(floor.level).padStart(2, '0')}
                </span>
                <span className="truncate text-xs font-medium">{floor.tier}</span>
              </div>
              <span
                className={`font-mono text-[11px] tabular-nums shrink-0 ${
                  isSelected ? 'text-[#0A0B0E]/80 font-semibold' : 'text-[#B8B5AD]'
                }`}
              >
                {floor.availableCount}/{floor.unitsCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected floor footer action */}
      {selectedSpec ? (
        <div className="border-t border-white/10 bg-[#12141A] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-medium text-[#D4AF37] tabular-nums">
              {selectedSpec.label} · {selectedSpec.elevationFt} ft
            </span>
            <button
              type="button"
              onClick={onClearSelection}
              className="text-[11px] text-[#B8B5AD] hover:text-[#F5F5F0] underline cursor-pointer"
            >
              Reset View
            </button>
          </div>
          <p className="text-xs text-[#F5F5F0]/85">
            {selectedSpec.tier} · {selectedSpec.availableCount} of {selectedSpec.unitsCount} available
          </p>
          <button
            type="button"
            onClick={() => onOpenFloorView(selectedSpec.level)}
            className="flex w-full items-center justify-center gap-1.5 rounded-md bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#0A0B0E] transition-colors hover:bg-[#E5C96B] cursor-pointer"
          >
            <span>View Floor Plan</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="border-t border-white/10 px-4 py-3 text-[11px] leading-relaxed text-[#B8B5AD]">
          Hover or select any floor to highlight its structural slab and inspect residences.
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Left Glassmorphic Level Selector Drawer */}
      <aside
        aria-label="Level Selector"
        className="hidden md:flex fixed left-5 top-22 bottom-28 z-30 w-64 flex-col overflow-hidden rounded-lg border border-white/12 bg-[#0A0B0E]/90 shadow-2xl"
      >
        {listContent}
      </aside>

      {/* Mobile Compact Level Picker Button + Slide-Over */}
      <div className="md:hidden fixed left-4 top-20 z-30">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex items-center gap-2 rounded-md border border-[#D4AF37]/45 bg-[#0A0B0E]/92 px-3.5 py-2.5 text-xs font-medium text-[#F5F5F0] shadow-xl cursor-pointer"
        >
          <Layers className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
          <span>{selectedSpec ? `${selectedSpec.label} · Inspect` : 'Select Floor (01–18)'}</span>
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex bg-black/70">
          <div className="h-full w-72 max-w-[85vw] border-r border-white/12 bg-[#0A0B0E] shadow-2xl">
            {listContent}
          </div>
          <button
            type="button"
            aria-label="Dismiss level directory"
            onClick={() => setMobileOpen(false)}
            className="flex-1 cursor-pointer"
          />
        </div>
      )}
    </>
  );
};
