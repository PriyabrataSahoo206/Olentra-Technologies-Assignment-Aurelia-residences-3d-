import React, { useReducer } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Moon, Pause, Play, Sun, Sunset } from 'lucide-react';
import { BRAND_INFO, LightingMode, getFloorByLevel, getUnitById } from './data/residences';
import { INITIAL_SPATIAL_STATE, spatialReducer } from './utils/stateMachine';
import { BuildingCanvas } from './components/scene/BuildingCanvas';
import { FloorPlate3D } from './components/scene/FloorPlate3D';
import { Panorama360Viewer } from './components/scene/Panorama360Viewer';
import { Navbar } from './components/ui/Navbar';
import { LevelSelectorDrawer } from './components/ui/LevelSelectorDrawer';
import { ResidenceSpecCard } from './components/ui/ResidenceSpecCard';
import { FloorPlanBlueprint } from './components/ui/FloorPlanBlueprint';
import { BookingModal } from './components/ui/BookingModal';
import { AboutModal } from './components/ui/AboutModal';
import { LoadingScreen } from './components/ui/LoadingScreen';

export default function App() {
  const [state, dispatch] = useReducer(spatialReducer, INITIAL_SPATIAL_STATE);

  const activeFloor = getFloorByLevel(state.selectedFloor ?? 12);
  const activeUnit = getUnitById(
    activeFloor.level,
    state.hoveredUnitId ?? state.selectedUnitId ?? activeFloor.units[0].id
  );
  const selectedUnit = getUnitById(
    activeFloor.level,
    state.selectedUnitId ?? activeFloor.units[0].id
  );

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#0A0B0E] text-[#F5F5F0]"
      data-view-state={state.view}
      data-lighting-mode={state.lightingMode}
    >
      <LoadingScreen />

      {/* Persistent Floating Luxury Top Navbar */}
      <Navbar
        view={state.view}
        lightingMode={state.lightingMode}
        selectedFloor={state.selectedFloor}
        onChangeLighting={(mode) => dispatch({ type: 'SET_LIGHTING', mode })}
        onGoBack={() => dispatch({ type: 'GO_BACK' })}
        onReturnHero={() => dispatch({ type: 'RETURN_HERO' })}
        onOpenAbout={() => dispatch({ type: 'OPEN_ABOUT' })}
        onOpenBooking={() => dispatch({ type: 'OPEN_BOOKING' })}
      />

      {/* Main Spatial Viewport State Machine */}
      <main className="relative h-full w-full">
        {/* HERO 3D Twin-Tower Architectural Scene */}
        {state.view === 'HERO' && (
          <div className="relative h-full w-full">
            <BuildingCanvas
              lightingMode={state.lightingMode}
              autoRotate={state.autoRotate}
              hoveredFloor={state.hoveredFloor}
              selectedFloor={state.selectedFloor}
              onHoverFloor={(level) => dispatch({ type: 'HOVER_FLOOR', level })}
              onSelectFloor={(level) => dispatch({ type: 'SELECT_FLOOR', level })}
              onOpenFloorView={(level) => dispatch({ type: 'OPEN_FLOOR_VIEW', level })}
            />

            {/* Left Level Selector Drawer (01-18) */}
            <LevelSelectorDrawer
              hoveredFloor={state.hoveredFloor}
              selectedFloor={state.selectedFloor}
              onHoverFloor={(level) => dispatch({ type: 'HOVER_FLOOR', level })}
              onSelectFloor={(level) => dispatch({ type: 'SELECT_FLOOR', level })}
              onClearSelection={() => dispatch({ type: 'CLEAR_FLOOR_SELECTION' })}
              onOpenFloorView={(level) => dispatch({ type: 'OPEN_FLOOR_VIEW', level })}
            />

            {/* Bottom-Left Editorial Architectural Title Overlay */}
            <div className="pointer-events-none fixed bottom-5 left-4 sm:left-6 md:left-[284px] right-4 z-20 flex flex-wrap items-end justify-between gap-4">
              <div className="pointer-events-auto max-w-lg rounded-lg border border-white/10 bg-[#0A0B0E]/88 px-5 py-4 shadow-2xl">
                <p className="font-mono text-[11px] tracking-[0.16em] text-[#D4AF37]">
                  {BRAND_INFO.developer}
                </p>
                <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-medium tracking-wide text-[#F5F5F0]">
                  {BRAND_INFO.name}
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-[#B8B5AD]">{BRAND_INFO.tagline}</p>

                {/* Mobile-only compact lighting + orbit row */}
                <div className="mt-2.5 flex sm:hidden items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {(['day', 'sunset', 'night'] as LightingMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => dispatch({ type: 'SET_LIGHTING', mode })}
                        className={`flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium capitalize cursor-pointer ${
                          state.lightingMode === mode
                            ? 'bg-[#D4AF37] text-[#0A0B0E] font-semibold'
                            : 'border border-white/12 text-[#B8B5AD]'
                        }`}
                      >
                        {mode === 'day' && <Sun className="h-3 w-3" aria-hidden="true" />}
                        {mode === 'sunset' && <Sunset className="h-3 w-3" aria-hidden="true" />}
                        {mode === 'night' && <Moon className="h-3 w-3" aria-hidden="true" />}
                        <span>{mode}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'TOGGLE_AUTO_ROTATE' })}
                    aria-pressed={state.autoRotate}
                    aria-label={state.autoRotate ? 'Pause orbit rotation' : 'Resume orbit rotation'}
                    className="flex h-7 w-7 items-center justify-center rounded border border-white/14 bg-[#12141A] text-[#D4AF37] cursor-pointer"
                  >
                    {state.autoRotate ? (
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {/* Compact Bottom-Right Orbit & Quick Floor CTA Controls (sm+) */}
              <div className="pointer-events-auto hidden sm:flex items-center gap-2">
                {state.selectedFloor !== null && (
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'OPEN_FLOOR_VIEW', level: state.selectedFloor! })}
                    className="flex items-center gap-1.5 rounded-md bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0A0B0E] shadow-xl transition-colors hover:bg-[#E5C96B] whitespace-nowrap cursor-pointer"
                  >
                    <span>View Level {String(state.selectedFloor).padStart(2, '0')} Plan</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => dispatch({ type: 'TOGGLE_AUTO_ROTATE' })}
                  aria-pressed={state.autoRotate}
                  aria-label={state.autoRotate ? 'Pause orbit rotation' : 'Resume orbit rotation'}
                  className="flex items-center gap-2 rounded-md border border-white/14 bg-[#0A0B0E]/90 px-3.5 py-2.5 text-xs font-medium text-[#F5F5F0] transition-colors hover:border-[#D4AF37]/55 whitespace-nowrap cursor-pointer"
                >
                  {state.autoRotate ? (
                    <Pause className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
                  ) : (
                    <Play className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
                  )}
                  <span>{state.autoRotate ? 'Auto-Orbit On' : 'Auto-Orbit Off'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FLOOR_VIEW 3D Architectural Cutaway Floor Plate */}
        <AnimatePresence mode="wait">
          {state.view === 'FLOOR_VIEW' && (
            <motion.div
              key={`floor-${activeFloor.level}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="relative h-full w-full"
            >
              <FloorPlate3D
                floor={activeFloor}
                hoveredUnitId={state.hoveredUnitId}
                selectedUnitId={selectedUnit.id}
                onHoverUnit={(unitId) => dispatch({ type: 'HOVER_UNIT', unitId })}
                onSelectUnit={(unitId) => dispatch({ type: 'SELECT_UNIT', unitId })}
              />

              {/* Top-left Floor Cutaway Context Header */}
              <div className="pointer-events-none fixed left-4 sm:left-7 top-20 z-20 max-w-sm rounded-lg border border-white/12 bg-[#0A0B0E]/90 px-4 py-3">
                <p className="font-mono text-[11px] text-[#D4AF37] tabular-nums">
                  {activeFloor.label} · Elevation {activeFloor.elevationFt} ft · {activeFloor.towersActive}
                </p>
                <h1 className="mt-0.5 font-serif text-2xl font-medium text-[#F5F5F0]">
                  {activeFloor.tier} Floor Plate
                </h1>
                <p className="mt-1 text-xs text-[#B8B5AD]">
                  Select any residence footprint to inspect architectural specifications and floor plans.
                </p>
              </div>

              {/* Floating Residence Spec Card */}
              <ResidenceSpecCard
                floor={activeFloor}
                activeUnit={activeUnit}
                onSelectUnit={(unitId) => dispatch({ type: 'SELECT_UNIT', unitId })}
                onInspectPlan={(unitId) => dispatch({ type: 'OPEN_APARTMENT_PLAN', unitId })}
              />
            </motion.div>
          )}

          {/* APARTMENT_PLAN Interactive SVG Architectural Blueprint */}
          {state.view === 'APARTMENT_PLAN' && (
            <motion.div
              key={`plan-${selectedUnit.id}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="h-full w-full"
            >
              <FloorPlanBlueprint
                floor={activeFloor}
                unit={selectedUnit}
                onLaunchTour360={() => dispatch({ type: 'OPEN_TOUR_360', roomId: 'living-kitchen' })}
                onBookViewing={() =>
                  dispatch({
                    type: 'OPEN_BOOKING',
                    floor: activeFloor.level,
                    unitId: selectedUnit.id,
                  })
                }
              />
            </motion.div>
          )}

          {/* TOUR_360 Interactive Panoramic Room Viewer */}
          {state.view === 'TOUR_360' && (
            <motion.div
              key="tour-360"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="h-full w-full"
            >
              <Panorama360Viewer
                activeRoomId={state.activePanoramaRoomId}
                onChangeRoom={(roomId) => dispatch({ type: 'SET_PANORAMA_ROOM', roomId })}
                unitLabel={`${activeFloor.label} · ${selectedUnit.id} (${selectedUnit.title})`}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Real-World Viewing Booking Modal */}
      <BookingModal
        open={state.bookingModalOpen}
        initialFloor={state.bookingPrefillFloor}
        initialUnitId={state.bookingPrefillUnitId}
        onClose={() => dispatch({ type: 'CLOSE_BOOKING' })}
      />

      {/* About Vanguard & Aurelia Modal */}
      <AboutModal
        open={state.aboutModalOpen}
        onClose={() => dispatch({ type: 'CLOSE_ABOUT' })}
        onOpenBooking={() => dispatch({ type: 'OPEN_BOOKING' })}
      />
    </div>
  );
}
