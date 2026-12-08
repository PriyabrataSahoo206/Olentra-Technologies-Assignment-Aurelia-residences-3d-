import { FLOORS, LightingMode, getFloorByLevel, getUnitById } from '../data/residences';

export type AppViewState = 'HERO' | 'FLOOR_VIEW' | 'APARTMENT_PLAN' | 'TOUR_360';

export interface SpatialAppState {
  view: AppViewState;
  lightingMode: LightingMode;
  autoRotate: boolean;
  hoveredFloor: number | null;
  selectedFloor: number | null;
  hoveredUnitId: string | null;
  selectedUnitId: string | null;
  activePanoramaRoomId: 'living-kitchen' | 'master-suite' | 'sky-terrace';
  bookingModalOpen: boolean;
  bookingPrefillFloor: number | null;
  bookingPrefillUnitId: string | null;
  aboutModalOpen: boolean;
}

export type SpatialAction =
  | { type: 'SET_LIGHTING'; mode: LightingMode }
  | { type: 'TOGGLE_AUTO_ROTATE' }
  | { type: 'HOVER_FLOOR'; level: number | null }
  | { type: 'SELECT_FLOOR'; level: number }
  | { type: 'CLEAR_FLOOR_SELECTION' }
  | { type: 'OPEN_FLOOR_VIEW'; level?: number }
  | { type: 'HOVER_UNIT'; unitId: string | null }
  | { type: 'SELECT_UNIT'; unitId: string }
  | { type: 'OPEN_APARTMENT_PLAN'; unitId?: string }
  | { type: 'OPEN_TOUR_360'; roomId?: 'living-kitchen' | 'master-suite' | 'sky-terrace' }
  | { type: 'SET_PANORAMA_ROOM'; roomId: 'living-kitchen' | 'master-suite' | 'sky-terrace' }
  | { type: 'GO_BACK' }
  | { type: 'RETURN_HERO' }
  | { type: 'OPEN_BOOKING'; floor?: number; unitId?: string }
  | { type: 'CLOSE_BOOKING' }
  | { type: 'OPEN_ABOUT' }
  | { type: 'CLOSE_ABOUT' };

export const INITIAL_SPATIAL_STATE: SpatialAppState = {
  view: 'HERO',
  lightingMode: 'sunset',
  autoRotate: true,
  hoveredFloor: null,
  selectedFloor: null,
  hoveredUnitId: null,
  selectedUnitId: null,
  activePanoramaRoomId: 'living-kitchen',
  bookingModalOpen: false,
  bookingPrefillFloor: null,
  bookingPrefillUnitId: null,
  aboutModalOpen: false,
};

export function clampFloorLevel(level: number): number {
  return Math.max(1, Math.min(FLOORS.length, Math.round(level)));
}

export function spatialReducer(state: SpatialAppState, action: SpatialAction): SpatialAppState {
  switch (action.type) {
    case 'SET_LIGHTING':
      return { ...state, lightingMode: action.mode };

    case 'TOGGLE_AUTO_ROTATE':
      return { ...state, autoRotate: !state.autoRotate };

    case 'HOVER_FLOOR':
      return {
        ...state,
        hoveredFloor: action.level === null ? null : clampFloorLevel(action.level),
      };

    case 'SELECT_FLOOR': {
      const level = clampFloorLevel(action.level);
      const floor = getFloorByLevel(level);
      return {
        ...state,
        selectedFloor: level,
        selectedUnitId: floor.units[0].id,
        autoRotate: false,
      };
    }

    case 'CLEAR_FLOOR_SELECTION':
      return {
        ...state,
        selectedFloor: null,
        hoveredFloor: null,
        selectedUnitId: null,
        hoveredUnitId: null,
        view: 'HERO',
      };

    case 'OPEN_FLOOR_VIEW': {
      const level = clampFloorLevel(action.level ?? state.selectedFloor ?? 12);
      const floor = getFloorByLevel(level);
      const unitId =
        state.selectedUnitId && floor.units.some((u) => u.id === state.selectedUnitId)
          ? state.selectedUnitId
          : floor.units[0].id;
      return {
        ...state,
        view: 'FLOOR_VIEW',
        selectedFloor: level,
        selectedUnitId: unitId,
        hoveredUnitId: null,
        autoRotate: false,
      };
    }

    case 'HOVER_UNIT':
      return { ...state, hoveredUnitId: action.unitId };

    case 'SELECT_UNIT':
      return { ...state, selectedUnitId: action.unitId };

    case 'OPEN_APARTMENT_PLAN': {
      const level = clampFloorLevel(state.selectedFloor ?? 12);
      const floor = getFloorByLevel(level);
      const targetUnit = action.unitId
        ? getUnitById(level, action.unitId)
        : getUnitById(level, state.selectedUnitId ?? floor.units[0].id);
      return {
        ...state,
        view: 'APARTMENT_PLAN',
        selectedFloor: level,
        selectedUnitId: targetUnit.id,
      };
    }

    case 'OPEN_TOUR_360':
      return {
        ...state,
        view: 'TOUR_360',
        activePanoramaRoomId: action.roomId ?? state.activePanoramaRoomId,
      };

    case 'SET_PANORAMA_ROOM':
      return { ...state, activePanoramaRoomId: action.roomId };

    case 'GO_BACK':
      if (state.view === 'TOUR_360') {
        return { ...state, view: 'APARTMENT_PLAN' };
      }
      if (state.view === 'APARTMENT_PLAN') {
        return { ...state, view: 'FLOOR_VIEW' };
      }
      if (state.view === 'FLOOR_VIEW') {
        return { ...state, view: 'HERO', hoveredUnitId: null };
      }
      return state;

    case 'RETURN_HERO':
      return {
        ...state,
        view: 'HERO',
        hoveredUnitId: null,
      };

    case 'OPEN_BOOKING': {
      const prefillFloor = action.floor ? clampFloorLevel(action.floor) : null;
      return {
        ...state,
        bookingModalOpen: true,
        aboutModalOpen: false,
        bookingPrefillFloor: prefillFloor,
        bookingPrefillUnitId: action.unitId ?? null,
      };
    }

    case 'CLOSE_BOOKING':
      return {
        ...state,
        bookingModalOpen: false,
        bookingPrefillFloor: null,
        bookingPrefillUnitId: null,
      };

    case 'OPEN_ABOUT':
      return { ...state, aboutModalOpen: true, bookingModalOpen: false };

    case 'CLOSE_ABOUT':
      return { ...state, aboutModalOpen: false };

    default:
      return state;
  }
}

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

export const FLOOR_HEIGHT_UNITS = 1.15;
export const PODIUM_TOP_Y = 2.6;

/** Computes vertical center Y of a given level in world units */
export function getFloorElevationY(level: number): number {
  const clamped = clampFloorLevel(level);
  return PODIUM_TOP_Y + (clamped - 0.5) * FLOOR_HEIGHT_UNITS;
}

/** Deterministic camera target pose for HERO overview or focused floor inspection */
export function getHeroCameraPose(selectedFloor: number | null): CameraPose {
  if (selectedFloor === null) {
    return {
      position: [31, 18.5, 38],
      target: [-2.2, 11.4, 0],
    };
  }
  const y = getFloorElevationY(selectedFloor);
  // Shift slightly toward Tower A for levels > 14 (Tower A only)
  const targetX = selectedFloor > 14 ? -5.2 : -1.8;
  return {
    position: [targetX + 16.5, y + 3.2, 19.0],
    target: [targetX, y, 0],
  };
}

export interface LightingRigConfig {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  skySunGlow: number;
  starIntensity: number;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
  uplightIntensity: number;
  windowEmissiveIntensity: number;
  windowEmissiveColor: string;
  exposure: number;
}

export const LIGHTING_RIGS: Record<LightingMode, LightingRigConfig> = {
  day: {
    skyTop: '#244770',
    skyMid: '#6893bd',
    skyHorizon: '#d3e1ee',
    skySunGlow: 0.45,
    starIntensity: 0.0,
    fogColor: '#c3d4e3',
    fogDensity: 0.0068,
    sunColor: '#fff6e6',
    sunIntensity: 2.55,
    sunPosition: [38, 48, 28],
    hemiSky: '#b7d5f0',
    hemiGround: '#3d4048',
    hemiIntensity: 1.15,
    rimColor: '#e2f0ff',
    rimIntensity: 0.58,
    uplightIntensity: 0.18,
    windowEmissiveIntensity: 0.14,
    windowEmissiveColor: '#ffe7b8',
    exposure: 1.08,
  },
  sunset: {
    skyTop: '#13192d',
    skyMid: '#5a3a4a',
    skyHorizon: '#dc8248',
    skySunGlow: 0.92,
    starIntensity: 0.12,
    fogColor: '#3e2926',
    fogDensity: 0.0078,
    sunColor: '#ff9d52',
    sunIntensity: 2.65,
    sunPosition: [-40, 15, 24],
    hemiSky: '#ec9c6b',
    hemiGround: '#1a1b24',
    hemiIntensity: 0.88,
    rimColor: '#ffd498',
    rimIntensity: 0.96,
    uplightIntensity: 0.85,
    windowEmissiveIntensity: 0.78,
    windowEmissiveColor: '#ffc270',
    exposure: 1.13,
  },
  night: {
    skyTop: '#04060b',
    skyMid: '#0b1220',
    skyHorizon: '#182135',
    skySunGlow: 0.16,
    starIntensity: 0.95,
    fogColor: '#090c14',
    fogDensity: 0.0088,
    sunColor: '#7ca2d6',
    sunIntensity: 0.92,
    sunPosition: [26, 36, -24],
    hemiSky: '#243554',
    hemiGround: '#0a0b0e',
    hemiIntensity: 0.58,
    rimColor: '#d4af37',
    rimIntensity: 0.82,
    uplightIntensity: 1.55,
    windowEmissiveIntensity: 1.55,
    windowEmissiveColor: '#ffd180',
    exposure: 1.16,
  },
};
