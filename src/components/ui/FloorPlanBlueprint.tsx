import React, { useState } from 'react';
import { Calendar, CheckCircle2, Clock, Compass, Eye, Maximize2 } from 'lucide-react';
import { BlueprintRoom, FloorSpec, UnitSpec } from '../../data/residences';

interface FloorPlanBlueprintProps {
  floor: FloorSpec;
  unit: UnitSpec;
  onLaunchTour360: () => void;
  onBookViewing: () => void;
}

function renderRoomFurniture(room: BlueprintRoom) {
  const { x, y, w, h } = room.rect;
  const stroke = 'rgba(245, 245, 240, 0.28)';

  if (room.category === 'living') {
    return (
      <g stroke={stroke} strokeWidth="1" fill="none" pointerEvents="none">
        {/* L-shaped architectural sofa */}
        <rect x={x + 28} y={y + 38} width={118} height={28} rx={2} />
        <rect x={x + 28} y={y + 66} width={30} height={62} rx={2} />
        {/* Coffee table */}
        <rect x={x + 74} y={y + 82} width={54} height={32} rx={1} />
        {/* 8-seater dining table */}
        <rect x={x + w - 120} y={y + h - 78} width={88} height={42} rx={2} />
        <circle cx={x + w - 104} cy={y + h - 86} r={5} />
        <circle cx={x + w - 76} cy={y + h - 86} r={5} />
        <circle cx={x + w - 48} cy={y + h - 86} r={5} />
        <circle cx={x + w - 104} cy={y + h - 28} r={5} />
        <circle cx={x + w - 76} cy={y + h - 28} r={5} />
        <circle cx={x + w - 48} cy={y + h - 28} r={5} />
      </g>
    );
  }

  if (room.category === 'kitchen') {
    return (
      <g stroke={stroke} strokeWidth="1" fill="none" pointerEvents="none">
        {/* Countertop U-run */}
        <rect x={x + 12} y={y + 12} width={w - 24} height={22} />
        {/* Center island */}
        <rect x={x + 36} y={y + 56} width={w - 72} height={32} />
        {/* Dual induction circles */}
        <circle cx={x + 56} cy={y + 72} r={6} />
        <circle cx={x + 74} cy={y + 72} r={6} />
        {/* Sink basin */}
        <rect x={x + w - 68} y={y + 16} width={28} height={14} />
      </g>
    );
  }

  if (room.category === 'bedroom') {
    const bedW = Math.min(w - 56, 94);
    const bedH = Math.min(h - 60, 82);
    const bx = x + (w - bedW) / 2;
    const by = y + h - bedH - 22;
    return (
      <g stroke={stroke} strokeWidth="1" fill="none" pointerEvents="none">
        {/* King bed frame & pillows */}
        <rect x={bx} y={by} width={bedW} height={bedH} rx={2} />
        <rect x={bx + 8} y={by + bedH - 20} width={bedW / 2 - 12} height={13} rx={2} />
        <rect x={bx + bedW / 2 + 4} y={by + bedH - 20} width={bedW / 2 - 12} height={13} rx={2} />
        {/* Side tables */}
        <rect x={bx - 16} y={by + bedH - 22} width={12} height={18} />
        <rect x={bx + bedW + 4} y={by + bedH - 22} width={12} height={18} />
      </g>
    );
  }

  if (room.category === 'bath') {
    return (
      <g stroke={stroke} strokeWidth="1" fill="none" pointerEvents="none">
        {/* Freestanding soaking tub */}
        <rect x={x + 16} y={y + 20} width={w - 32} height={34} rx={14} />
        {/* Twin vanity sinks */}
        <rect x={x + 14} y={y + h - 34} width={w - 28} height={20} />
        <circle cx={x + w * 0.34} cy={y + h - 24} r={6} />
        <circle cx={x + w * 0.66} cy={y + h - 24} r={6} />
      </g>
    );
  }

  if (room.category === 'balcony') {
    const lines = [];
    for (let dx = x + 16; dx < x + w - 8; dx += 18) {
      lines.push(
        <line key={dx} x1={dx} y1={y + 4} x2={dx} y2={y + h - 4} stroke="rgba(212,175,55,0.16)" strokeWidth="1" />
      );
    }
    return <g pointerEvents="none">{lines}</g>;
  }

  if (room.category === 'study') {
    return (
      <g stroke={stroke} strokeWidth="1" fill="none" pointerEvents="none">
        <rect x={x + 18} y={y + 28} width={w - 36} height={24} />
        <circle cx={x + w / 2} cy={y + 68} r={9} />
      </g>
    );
  }

  return null;
}

export const FloorPlanBlueprint: React.FC<FloorPlanBlueprintProps> = ({
  floor,
  unit,
  onLaunchTour360,
  onBookViewing,
}) => {
  const [activeRoomId, setActiveRoomId] = useState<string>(unit.rooms[0]?.id ?? 'living');
  const activeRoom = unit.rooms.find((r) => r.id === activeRoomId) ?? unit.rooms[0];

  const isAvailable = unit.status === 'Available';

  return (
    <div
      className="h-full w-full overflow-y-auto aurelia-scroll bg-[#0A0B0E] pt-20 pb-10 px-4 sm:px-7"
      data-testid="apartment-plan-view"
    >
      <div className="mx-auto max-w-[1440px] grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left/Center Architectural CAD Blueprint Canvas (8 cols) */}
        <section className="lg:col-span-8 flex flex-col rounded-lg border border-white/12 bg-[#0E1117] p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <p className="font-mono text-xs text-[#D4AF37] tabular-nums">
                {floor.label} · Residence {unit.id} · Scale 1:100
              </p>
              <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-medium text-[#F5F5F0]">
                {unit.title} — Architectural Blueprint
              </h1>
            </div>
            <div
              className={`flex items-center gap-1.5 text-xs font-medium ${
                isAvailable ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {isAvailable ? (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Clock className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{unit.status}</span>
            </div>
          </div>

          {/* Interactive Precision SVG Floor Plan */}
          <div className="relative mt-4 flex-1 flex items-center justify-center rounded-md border border-white/8 bg-[#090B0F] p-2 sm:p-4">
            <svg
              viewBox="0 0 800 560"
              className="w-full h-auto max-h-[540px]"
              role="img"
              aria-label={`Interactive architectural floor plan for ${unit.title}`}
            >
              <defs>
                <pattern id="cadGridMinor" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(245,245,240,0.035)" strokeWidth="0.7" />
                </pattern>
                <pattern id="cadGridMajor" width="100" height="100" patternUnits="userSpaceOnUse">
                  <rect width="100" height="100" fill="url(#cadGridMinor)" />
                  <path d="M 100 0 L 0 0 0 100" fill="none" stroke="rgba(212,175,55,0.08)" strokeWidth="0.8" />
                </pattern>
              </defs>

              {/* Drafting Paper Grid */}
              <rect x="0" y="0" width="800" height="560" fill="url(#cadGridMajor)" />

              {/* Outer Overall Dimension Lines */}
              <g stroke="rgba(212,175,55,0.45)" strokeWidth="1" fill="rgba(212,175,55,0.85)">
                <line x1="75" y1="516" x2="730" y2="516" />
                <line x1="75" y1="510" x2="75" y2="522" />
                <line x1="730" y1="510" x2="730" y2="522" />
                <text x="402" y="534" textAnchor="middle" fontSize="11" fontFamily="JetBrains Mono, monospace">
                  OVERALL SPAN — 64&apos; 6&quot; (19.66 m)
                </text>

                <line x1="38" y1="28" x2="38" y2="482" />
                <line x1="32" y1="28" x2="44" y2="28" />
                <line x1="32" y1="482" x2="44" y2="482" />
                <text
                  x="24"
                  y="255"
                  textAnchor="middle"
                  fontSize="11"
                  fontFamily="JetBrains Mono, monospace"
                  transform="rotate(-90 24 255)"
                >
                  DEPTH — 44&apos; 0&quot; (13.41 m)
                </text>
              </g>

              {/* Interactive Room Footprints */}
              {unit.rooms.map((room) => {
                const isSelected = room.id === activeRoom.id;
                const { x, y, w, h } = room.rect;
                return (
                  <g
                    key={room.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${room.name}, ${room.dimensions}, ${room.areaSqFt} square feet`}
                    onClick={() => setActiveRoomId(room.id)}
                    onMouseEnter={() => setActiveRoomId(room.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveRoomId(room.id);
                      }
                    }}
                    className="cursor-pointer outline-none"
                  >
                    {/* Room Fill */}
                    <rect
                      x={x}
                      y={y}
                      width={w}
                      height={h}
                      fill={
                        isSelected
                          ? 'rgba(212, 175, 55, 0.16)'
                          : room.category === 'balcony'
                            ? 'rgba(110, 80, 52, 0.14)'
                            : 'rgba(24, 27, 34, 0.65)'
                      }
                      stroke={isSelected ? '#D4AF37' : 'rgba(245, 245, 240, 0.55)'}
                      strokeWidth={isSelected ? 2.6 : 1.5}
                    />

                    {/* Thick Structural Perimeter Wall Inlay */}
                    <rect
                      x={x + 4}
                      y={y + 4}
                      width={Math.max(w - 8, 2)}
                      height={Math.max(h - 8, 2)}
                      fill="none"
                      stroke={isSelected ? 'rgba(212,175,55,0.45)' : 'rgba(245,245,240,0.12)'}
                      strokeWidth="1"
                      pointerEvents="none"
                    />

                    {/* Structural Shear Columns at Room Corners */}
                    {room.category !== 'balcony' && (
                      <g fill={isSelected ? '#D4AF37' : 'rgba(245,245,240,0.55)'} pointerEvents="none">
                        <rect x={x - 3} y={y - 3} width={6} height={6} />
                        <rect x={x + w - 3} y={y - 3} width={6} height={6} />
                        <rect x={x - 3} y={y + h - 3} width={6} height={6} />
                        <rect x={x + w - 3} y={y + h - 3} width={6} height={6} />
                      </g>
                    )}

                    {/* Double-Glazed Exterior Facade Band along North Terrace Edge */}
                    {room.category === 'living' && (
                      <g pointerEvents="none">
                        <line x1={x + 12} y1={y} x2={x + w - 12} y2={y} stroke="#7EC4E8" strokeWidth="3.2" strokeOpacity="0.65" />
                        <line x1={x + 12} y1={y + 2} x2={x + w - 12} y2={y + 2} stroke="#D4AF37" strokeWidth="0.9" strokeOpacity="0.7" />
                      </g>
                    )}

                    {/* Furniture & Glazing Line Art */}
                    {renderRoomFurniture(room)}

                    {/* Architectural 90° Door Swing Arc */}
                    {room.category !== 'balcony' && (
                      <g stroke="rgba(212,175,55,0.5)" strokeWidth="1" fill="none" pointerEvents="none">
                        <path d={`M ${x + 14} ${y + h} A 22 22 0 0 1 ${x + 36} ${y + h - 22}`} strokeDasharray="3 2" />
                        <line x1={x + 14} y1={y + h} x2={x + 14} y2={y + h - 22} />
                      </g>
                    )}

                    {/* Room Title & Dimension Callout (auto-wrapped for narrow spaces) */}
                    {(() => {
                      const narrow = w < 155;
                      const words = room.name.split(' ');
                      const splitLines =
                        narrow && words.length > 1
                          ? [
                              words.slice(0, Math.ceil(words.length / 2)).join(' '),
                              words.slice(Math.ceil(words.length / 2)).join(' '),
                            ]
                          : [room.name];
                      return (
                        <>
                          <text
                            x={room.labelPos.x}
                            y={splitLines.length > 1 ? room.labelPos.y - 12 : room.labelPos.y - 5}
                            textAnchor="middle"
                            fill={isSelected ? '#F5F5F0' : '#D9D6CE'}
                            fontSize={narrow ? '10' : '12'}
                            fontWeight={isSelected ? '600' : '500'}
                            fontFamily="Plus Jakarta Sans, sans-serif"
                            pointerEvents="none"
                          >
                            {splitLines.map((line, idx) => (
                              <tspan
                                key={idx}
                                x={room.labelPos.x}
                                dy={idx === 0 ? 0 : 12}
                              >
                                {line}
                              </tspan>
                            ))}
                          </text>
                          <text
                            x={room.labelPos.x}
                            y={splitLines.length > 1 ? room.labelPos.y + 15 : room.labelPos.y + 12}
                            textAnchor="middle"
                            fill={isSelected ? '#D4AF37' : '#9E9B93'}
                            fontSize={narrow ? '9' : '10.5'}
                            fontFamily="JetBrains Mono, monospace"
                            pointerEvents="none"
                          >
                            {narrow ? room.dimensions : `${room.dimensions} · ${room.areaSqFt} sq ft`}
                          </text>
                        </>
                      );
                    })()}
                  </g>
                );
              })}

              {/* Compass Orientation Rose (Top Right) */}
              <g transform="translate(744, 62)">
                <circle cx="0" cy="0" r="24" fill="#0E1117" stroke="rgba(212,175,55,0.45)" strokeWidth="1.2" />
                <polygon points="0,-19 4,-2 0,-6 -4,-2" fill="#D4AF37" />
                <polygon points="0,19 4,2 0,6 -4,2" fill="rgba(245,245,240,0.35)" />
                <line x1="-18" y1="0" x2="18" y2="0" stroke="rgba(245,245,240,0.25)" strokeWidth="0.9" />
                <text
                  x="0"
                  y="-29"
                  textAnchor="middle"
                  fill="#D4AF37"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  N
                </text>
                <text
                  x="0"
                  y="38"
                  textAnchor="middle"
                  fill="#B8B5AD"
                  fontSize="8.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {unit.facing}
                </text>
              </g>
            </svg>
          </div>

          {/* Active Room Dimension Readout Strip */}
          {activeRoom && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-md border border-[#D4AF37]/30 bg-[#12141A] px-4 py-3">
              <div>
                <p className="text-[11px] text-[#D4AF37]">Selected Space</p>
                <p className="font-serif text-xl text-[#F5F5F0]">{activeRoom.name}</p>
              </div>
              <div className="flex flex-wrap items-center gap-6 text-xs">
                <div>
                  <span className="block text-[#B8B5AD]">Dimensions</span>
                  <span className="font-mono text-[#F5F5F0] tabular-nums">{activeRoom.dimensions}</span>
                </div>
                <div>
                  <span className="block text-[#B8B5AD]">Net Area</span>
                  <span className="font-mono text-[#F5F5F0] tabular-nums">{activeRoom.areaSqFt} sq. ft.</span>
                </div>
                <div>
                  <span className="block text-[#B8B5AD]">Interior Finish</span>
                  <span className="text-[#F5F5F0]">{activeRoom.finish}</span>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right Architectural Metrics, Room Directory & Actions (4 cols) */}
        <aside className="lg:col-span-4 flex flex-col justify-between rounded-lg border border-white/12 bg-[#12141A] p-5 sm:p-6 space-y-6">
          <div className="space-y-5">
            <div>
              <h2 className="font-serif text-2xl font-medium text-[#F5F5F0]">Architectural Metrics</h2>
              <p className="mt-1 text-xs text-[#B8B5AD]">{unit.subtitle}</p>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-md border border-white/8 bg-[#0A0B0E] p-3">
                <dt className="text-[#B8B5AD]">RERA Carpet Area</dt>
                <dd className="mt-1 font-mono text-base font-medium text-[#F5F5F0] tabular-nums">
                  {unit.carpetAreaSqFt.toLocaleString()} sq ft
                </dd>
              </div>
              <div className="rounded-md border border-white/8 bg-[#0A0B0E] p-3">
                <dt className="text-[#B8B5AD]">Super Built-Up Area</dt>
                <dd className="mt-1 font-mono text-base font-medium text-[#F5F5F0] tabular-nums">
                  {unit.builtUpAreaSqFt.toLocaleString()} sq ft
                </dd>
              </div>
              <div className="rounded-md border border-white/8 bg-[#0A0B0E] p-3">
                <dt className="flex items-center gap-1 text-[#B8B5AD]">
                  <Maximize2 className="h-3 w-3 text-[#D4AF37]" aria-hidden="true" />
                  <span>Floor-to-Ceiling Height</span>
                </dt>
                <dd className="mt-1 font-mono text-base font-medium text-[#F5F5F0] tabular-nums">
                  {unit.ceilingHeightFt.toFixed(1)} ft
                </dd>
              </div>
              <div className="rounded-md border border-white/8 bg-[#0A0B0E] p-3">
                <dt className="flex items-center gap-1 text-[#B8B5AD]">
                  <Compass className="h-3 w-3 text-[#D4AF37]" aria-hidden="true" />
                  <span>Vastu Orientation</span>
                </dt>
                <dd className="mt-1 text-sm font-medium text-[#F5F5F0]">{unit.facing}</dd>
              </div>
            </dl>

            {/* Interactive Room Directory */}
            <div>
              <h3 className="text-xs font-semibold text-[#D4AF37]">Interactive Room Schedule</h3>
              <div className="mt-2.5 max-h-56 overflow-y-auto aurelia-scroll space-y-1 pr-1">
                {unit.rooms.map((room) => {
                  const active = room.id === activeRoom.id;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => setActiveRoomId(room.id)}
                      className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                        active
                          ? 'border border-[#D4AF37]/50 bg-[#D4AF37]/14 text-[#F5F5F0]'
                          : 'border border-transparent bg-[#0A0B0E]/60 text-[#B8B5AD] hover:text-[#F5F5F0]'
                      }`}
                    >
                      <span className="font-medium truncate pr-2">{room.name}</span>
                      <span className="font-mono text-[11px] tabular-nums shrink-0 text-[#D4AF37]">
                        {room.dimensions}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="space-y-2.5 border-t border-white/10 pt-5">
            <button
              type="button"
              onClick={onLaunchTour360}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#D4AF37] px-4 py-3 text-xs font-semibold text-[#0A0B0E] transition-colors hover:bg-[#E5C96B] cursor-pointer"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span>360° Room Tour</span>
            </button>
            <button
              type="button"
              onClick={onBookViewing}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-[#D4AF37]/55 bg-[#0A0B0E] px-4 py-3 text-xs font-semibold text-[#F5F5F0] transition-colors hover:bg-[#D4AF37]/12 cursor-pointer"
            >
              <Calendar className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
              <span>Book a Viewing for This Residence</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
