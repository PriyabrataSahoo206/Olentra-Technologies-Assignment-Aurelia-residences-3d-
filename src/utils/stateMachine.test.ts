import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_SPATIAL_STATE,
  spatialReducer,
  getHeroCameraPose,
  getFloorElevationY,
  LIGHTING_RIGS,
} from './stateMachine';
import { FLOORS } from '../data/residences';

test('residences dataset defines all 18 floors with 4 units per floor', () => {
  assert.equal(FLOORS.length, 18);
  for (const floor of FLOORS) {
    assert.equal(floor.units.length, 4);
    assert.equal(floor.unitsCount, 4);
  }
  assert.equal(FLOORS[13].towersActive, 'Both Towers');
  assert.equal(FLOORS[14].towersActive, 'Tower A Only');
});

test('state machine transitions cleanly from HERO -> FLOOR_VIEW -> APARTMENT_PLAN -> TOUR_360 and back', () => {
  let state = INITIAL_SPATIAL_STATE;
  assert.equal(state.view, 'HERO');

  state = spatialReducer(state, { type: 'SELECT_FLOOR', level: 12 });
  assert.equal(state.selectedFloor, 12);
  assert.equal(state.autoRotate, false);
  assert.equal(state.selectedUnitId, 'L12-A');

  state = spatialReducer(state, { type: 'OPEN_FLOOR_VIEW' });
  assert.equal(state.view, 'FLOOR_VIEW');
  assert.equal(state.selectedFloor, 12);

  state = spatialReducer(state, { type: 'OPEN_APARTMENT_PLAN', unitId: 'L12-C' });
  assert.equal(state.view, 'APARTMENT_PLAN');
  assert.equal(state.selectedUnitId, 'L12-C');

  state = spatialReducer(state, { type: 'OPEN_TOUR_360', roomId: 'sky-terrace' });
  assert.equal(state.view, 'TOUR_360');
  assert.equal(state.activePanoramaRoomId, 'sky-terrace');

  state = spatialReducer(state, { type: 'GO_BACK' });
  assert.equal(state.view, 'APARTMENT_PLAN');

  state = spatialReducer(state, { type: 'GO_BACK' });
  assert.equal(state.view, 'FLOOR_VIEW');

  state = spatialReducer(state, { type: 'GO_BACK' });
  assert.equal(state.view, 'HERO');
});

test('camera pose height increases monotonically across floors 1 to 18', () => {
  let previousY = -Infinity;
  for (let level = 1; level <= 18; level++) {
    const y = getFloorElevationY(level);
    assert.ok(y > previousY, `Expected floor ${level} elevation (${y}) > ${previousY}`);
    previousY = y;
    const pose = getHeroCameraPose(level);
    assert.equal(pose.target[1], y);
  }
});

test('lighting rigs define distinct emissive intensity across day, sunset, and night', () => {
  assert.ok(LIGHTING_RIGS.day.windowEmissiveIntensity < LIGHTING_RIGS.sunset.windowEmissiveIntensity);
  assert.ok(LIGHTING_RIGS.sunset.windowEmissiveIntensity < LIGHTING_RIGS.night.windowEmissiveIntensity);
  assert.ok(LIGHTING_RIGS.day.uplightIntensity < LIGHTING_RIGS.night.uplightIntensity);
});

test('Level 10 is Skybridge Suites and booking modal stays empty unless prefilled from a residence', () => {
  const level10 = FLOORS.find((f) => f.level === 10);
  assert.ok(level10);
  assert.equal(level10.tier, 'Skybridge Suites');
  assert.deepEqual(
    level10.units.map((u) => u.title),
    ['3 Bed Corner Penthouse', '2 Bed Park View', '3 Bed Skyline Residence', '2 Bed + Study']
  );

  // Opening from top navbar leaves prefill null
  let s = spatialReducer(INITIAL_SPATIAL_STATE, { type: 'SELECT_FLOOR', level: 12 });
  s = spatialReducer(s, { type: 'OPEN_BOOKING' });
  assert.equal(s.bookingModalOpen, true);
  assert.equal(s.bookingPrefillFloor, null);
  assert.equal(s.bookingPrefillUnitId, null);

  // Opening from a specific residence pre-selects that floor and unit
  s = spatialReducer(s, { type: 'OPEN_BOOKING', floor: 12, unitId: 'L12-A' });
  assert.equal(s.bookingPrefillFloor, 12);
  assert.equal(s.bookingPrefillUnitId, 'L12-A');
});

