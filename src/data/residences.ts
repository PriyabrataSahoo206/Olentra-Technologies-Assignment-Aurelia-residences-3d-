export type LightingMode = 'day' | 'sunset' | 'night';

export type UnitStatus = 'Available' | 'Reserved';

export interface BlueprintRoom {
  id: string;
  name: string;
  dimensions: string;
  areaSqFt: number;
  finish: string;
  /** Coordinates in the 800x560 architectural SVG viewBox */
  rect: { x: number; y: number; w: number; h: number };
  labelPos: { x: number; y: number };
  category: 'living' | 'kitchen' | 'bedroom' | 'bath' | 'balcony' | 'study' | 'foyer';
}

export interface UnitSpec {
  id: string;
  code: 'A' | 'B' | 'C' | 'D';
  title: string;
  subtitle: string;
  totalAreaSqFt: number;
  carpetAreaSqFt: number;
  builtUpAreaSqFt: number;
  ceilingHeightFt: number;
  facing: string;
  bedrooms: number;
  bathrooms: number;
  balconies: string;
  status: UnitStatus;
  priceCrore: string;
  /** Footprint quadrant in 3D FloorPlate3D local space */
  quadrant: { x: number; z: number; w: number; d: number };
  accentColor: string;
  rooms: BlueprintRoom[];
}

export interface FloorSpec {
  level: number;
  label: string;
  tier: 'Podium Residences' | 'Garden Terraces' | 'Skybridge Suites' | 'Sky Residences' | 'Crown Penthouses';
  elevationFt: number;
  towersActive: 'Both Towers' | 'Tower A Only';
  unitsCount: number;
  availableCount: number;
  units: UnitSpec[];
}

export interface PanoramaHotspot {
  id: string;
  title: string;
  material: string;
  specification: string;
  /** Normalized spherical coordinates: yaw (deg -180..180), pitch (deg -60..60) */
  yaw: number;
  pitch: number;
}

export interface PanoramaRoom {
  id: 'living-kitchen' | 'master-suite' | 'sky-terrace';
  label: string;
  shortLabel: string;
  description: string;
  imageUrl: string;
  initialYaw: number;
  initialPitch: number;
  hotspots: PanoramaHotspot[];
}

export const BRAND_INFO = {
  name: 'AURELIA RESIDENCES',
  developer: 'Vanguard Architectural Developments',
  location: 'Financial District, Hyderabad',
  tagline: 'Sculpted Glass & Skyward Living in the Financial District, Hyderabad',
  aboutImageUrl: '/src/assets/images/about_aurelia_pavilion_1796724664003.jpg',
  towerAFloors: 18,
  towerBFloors: 14,
  skybridgeLevel: 10,
  totalResidences: 72,
  completionQuarter: 'Q4 2027',
  reraNumber: 'TS-RERA-P02400008941',
};

export const PANORAMA_ROOMS: PanoramaRoom[] = [
  {
    id: 'living-kitchen',
    label: 'Living Room & Gourmet Kitchen',
    shortLabel: 'Living & Kitchen',
    description:
      'Double-height corner salon flowing into a monolithic Statuario marble culinary island with uninterrupted skyline glazing.',
    imageUrl: '/src/assets/images/pano_living_kitchen_1796724661358.jpg',
    initialYaw: 0,
    initialPitch: -2,
    hotspots: [
      {
        id: 'hs-marble',
        title: 'Italian Statuario Marble',
        material: 'Book-Matched Carrara Quarry Stone',
        specification: '24mm honed slabs with micro-bevel seamless joints and acoustic underlayment.',
        yaw: -26,
        pitch: -20,
      },
      {
        id: 'hs-facade',
        title: 'Acoustic Double-Glazed Curtain Wall',
        material: 'Low-E Laminated Structural Glazing',
        specification: '44 dB acoustic attenuation, UV-filtered solar coating, floor-to-ceiling 11.5 ft span.',
        yaw: -72,
        pitch: 4,
      },
      {
        id: 'hs-kitchen',
        title: 'Monolithic Culinary Island',
        material: 'Brushed Champagne Brass & Smoked Oak',
        specification: 'Integrated Gaggenau induction suite, concealed downdraft ventilation, waterfall edge.',
        yaw: 44,
        pitch: -10,
      },
    ],
  },
  {
    id: 'master-suite',
    label: 'Master Bedroom Suite',
    shortLabel: 'Master Suite',
    description:
      'Private corner sanctuary clad in vertical American walnut fluting, honed Roman travertine, and motorized linen drapery.',
    imageUrl: '/src/assets/images/pano_master_suite_1796724662286.jpg',
    initialYaw: 0,
    initialPitch: -4,
    hotspots: [
      {
        id: 'hs-walnut',
        title: 'Fluted American Walnut Acoustic Wall',
        material: 'FSC-Certified Kiln-Dried Timber',
        specification: 'Hand-oiled matte finish with recessed 2700K indirect architectural cove illumination.',
        yaw: 6,
        pitch: 6,
      },
      {
        id: 'hs-travertine',
        title: 'Honed Roman Travertine Flooring',
        material: 'Vein-Cut Natural Limestone',
        specification: 'Radiant climate-neutral surface paired with hand-knotted Himalayan wool inset.',
        yaw: -28,
        pitch: -22,
      },
      {
        id: 'hs-glazing',
        title: '270° Panoramic Corner Glazing',
        material: 'Frameless Structural Glass',
        specification: 'Motorized blackout and sheer Lutron drapery recessed into shadow-gap ceiling pockets.',
        yaw: 60,
        pitch: 2,
      },
    ],
  },
  {
    id: 'sky-terrace',
    label: 'Private Sky Terrace',
    shortLabel: 'Sky Terrace',
    description:
      'Cantilevered 18th-level outdoor veranda featuring Burmese teak decking, heated plunge reflection basin, and sunset lake vistas.',
    imageUrl: '/src/assets/images/pano_sky_terrace_1796724662847.jpg',
    initialYaw: -10,
    initialPitch: -4,
    hotspots: [
      {
        id: 'hs-teak',
        title: 'Marine-Grade Burmese Teak Decking',
        material: 'Curved Radial Hardwood Planks',
        specification: 'Hidden stainless fasteners over ventilated pedestal drainage system with warm step washers.',
        yaw: 4,
        pitch: -24,
      },
      {
        id: 'hs-pool',
        title: 'Cantilevered Plunge Reflection Basin',
        material: 'Black Basalt Infinity Spillway',
        specification: 'Temperature-controlled salt-purified plunge pool aligned with Osman Sagar horizon.',
        yaw: -42,
        pitch: -12,
      },
      {
        id: 'hs-balustrade',
        title: 'Frameless Laminated Sky Balustrade',
        material: '21.5mm Tempered SentryGlas',
        specification: 'Zero top-rail visual obstruction with wind-baffle acoustic perimeter channel.',
        yaw: 52,
        pitch: -6,
      },
    ],
  },
];

const ROOM_TEMPLATES: Record<'A' | 'B' | 'C' | 'D', BlueprintRoom[]> = {
  A: [
    {
      id: 'living',
      name: 'Grand Living & Dining',
      dimensions: '28\'6" × 19\'0"',
      areaSqFt: 542,
      finish: 'Italian Statuario Marble',
      rect: { x: 80, y: 80, w: 340, h: 220 },
      labelPos: { x: 250, y: 185 },
      category: 'living',
    },
    {
      id: 'kitchen',
      name: "Chef's Kitchen & Utility",
      dimensions: '16\'0" × 12\'6"',
      areaSqFt: 200,
      finish: 'Smoked Oak & Quartzite Island',
      rect: { x: 420, y: 80, w: 190, h: 145 },
      labelPos: { x: 515, y: 150 },
      category: 'kitchen',
    },
    {
      id: 'foyer',
      name: 'Private Lift Foyer',
      dimensions: '12\'0" × 9\'6"',
      areaSqFt: 114,
      finish: 'Brushed Brass Portal & Stone',
      rect: { x: 420, y: 225, w: 190, h: 75 },
      labelPos: { x: 515, y: 263 },
      category: 'foyer',
    },
    {
      id: 'master',
      name: 'Master Suite',
      dimensions: '20\'0" × 16\'0"',
      areaSqFt: 320,
      finish: 'American Walnut & Travertine',
      rect: { x: 80, y: 300, w: 230, h: 175 },
      labelPos: { x: 195, y: 385 },
      category: 'bedroom',
    },
    {
      id: 'master-bath',
      name: 'Master Spa Bath',
      dimensions: '12\'6" × 10\'0"',
      areaSqFt: 125,
      finish: 'Book-Matched Calacatta & Rain Shower',
      rect: { x: 310, y: 300, w: 135, h: 175 },
      labelPos: { x: 377, y: 385 },
      category: 'bath',
    },
    {
      id: 'guest-bed',
      name: 'Guest Bedroom 02',
      dimensions: '15\'6" × 13\'6"',
      areaSqFt: 209,
      finish: 'Honed Oak & Linen Paneling',
      rect: { x: 445, y: 300, w: 165, h: 175 },
      labelPos: { x: 527, y: 385 },
      category: 'bedroom',
    },
    {
      id: 'suite-3',
      name: 'Sky Bedroom 03',
      dimensions: '14\'6" × 13\'0"',
      areaSqFt: 188,
      finish: 'European White Oak Parquet',
      rect: { x: 610, y: 225, w: 120, h: 250 },
      labelPos: { x: 670, y: 348 },
      category: 'bedroom',
    },
    {
      id: 'balcony',
      name: 'Wrap-Around Sky Deck Balcony',
      dimensions: '38\'0" × 7\'6"',
      areaSqFt: 285,
      finish: 'Burmese Teak Deck & Frameless Glass',
      rect: { x: 80, y: 28, w: 530, h: 52 },
      labelPos: { x: 345, y: 55 },
      category: 'balcony',
    },
  ],
  B: [
    {
      id: 'living',
      name: 'Park-View Living & Dining',
      dimensions: '24\'0" × 16\'6"',
      areaSqFt: 396,
      finish: 'Honed Italian Limestone',
      rect: { x: 90, y: 90, w: 320, h: 205 },
      labelPos: { x: 250, y: 190 },
      category: 'living',
    },
    {
      id: 'kitchen',
      name: 'Open Gourmet Kitchen',
      dimensions: '14\'0" × 11\'6"',
      areaSqFt: 161,
      finish: 'Matte Obsidian Lacquer & Brass',
      rect: { x: 410, y: 90, w: 195, h: 130 },
      labelPos: { x: 507, y: 155 },
      category: 'kitchen',
    },
    {
      id: 'foyer',
      name: 'Gallery Entry Foyer',
      dimensions: '11\'6" × 8\'0"',
      areaSqFt: 92,
      finish: 'Fluted Bronze & Limestone',
      rect: { x: 410, y: 220, w: 195, h: 75 },
      labelPos: { x: 507, y: 258 },
      category: 'foyer',
    },
    {
      id: 'master',
      name: 'Master Suite',
      dimensions: '18\'0" × 14\'6"',
      areaSqFt: 261,
      finish: 'Walnut Veneer & Wool Carpet',
      rect: { x: 90, y: 295, w: 250, h: 175 },
      labelPos: { x: 215, y: 382 },
      category: 'bedroom',
    },
    {
      id: 'master-bath',
      name: 'En-Suite Bath & Dressing',
      dimensions: '12\'0" × 9\'6"',
      areaSqFt: 114,
      finish: 'Pietra Grey Stone & Dornbracht',
      rect: { x: 340, y: 295, w: 120, h: 175 },
      labelPos: { x: 400, y: 382 },
      category: 'bath',
    },
    {
      id: 'guest-bed',
      name: 'Park Guest Bedroom',
      dimensions: '15\'0" × 13\'0"',
      areaSqFt: 195,
      finish: 'White Oak Engineered Timber',
      rect: { x: 460, y: 295, w: 245, h: 175 },
      labelPos: { x: 582, y: 382 },
      category: 'bedroom',
    },
    {
      id: 'balcony',
      name: 'Garden Canopy Terrace',
      dimensions: '28\'0" × 7\'0"',
      areaSqFt: 196,
      finish: 'Thermo-Ash Decking & Planter Edge',
      rect: { x: 90, y: 34, w: 420, h: 56 },
      labelPos: { x: 300, y: 63 },
      category: 'balcony',
    },
  ],
  C: [
    {
      id: 'living',
      name: 'Double-Height Skyline Salon',
      dimensions: '30\'0" × 20\'0"',
      areaSqFt: 600,
      finish: 'Statuario Venato Slab Flooring',
      rect: { x: 75, y: 82, w: 355, h: 220 },
      labelPos: { x: 252, y: 190 },
      category: 'living',
    },
    {
      id: 'kitchen',
      name: 'Show Kitchen & Wet Pantry',
      dimensions: '17\'6" × 13\'0"',
      areaSqFt: 228,
      finish: 'Taj Mahal Quartzite & Bronze',
      rect: { x: 430, y: 82, w: 205, h: 150 },
      labelPos: { x: 532, y: 156 },
      category: 'kitchen',
    },
    {
      id: 'foyer',
      name: 'Sculptural Stair Atrium',
      dimensions: '14\'0" × 10\'0"',
      areaSqFt: 140,
      finish: 'Cantilevered Marble Treads',
      rect: { x: 430, y: 232, w: 205, h: 70 },
      labelPos: { x: 532, y: 267 },
      category: 'foyer',
    },
    {
      id: 'master',
      name: 'Primary Skyline Suite',
      dimensions: '21\'0" × 16\'6"',
      areaSqFt: 346,
      finish: 'Smoked Walnut & Silk Plaster',
      rect: { x: 75, y: 302, w: 240, h: 180 },
      labelPos: { x: 195, y: 392 },
      category: 'bedroom',
    },
    {
      id: 'master-bath',
      name: 'Panoramic Soaking Bath',
      dimensions: '13\'6" × 10\'6"',
      areaSqFt: 142,
      finish: 'Freestanding Stone Tub & Heated Floors',
      rect: { x: 315, y: 302, w: 140, h: 180 },
      labelPos: { x: 385, y: 392 },
      category: 'bath',
    },
    {
      id: 'guest-bed',
      name: 'Duplex Bedroom 02',
      dimensions: '16\'0" × 13\'6"',
      areaSqFt: 216,
      finish: 'Natural Oak & Linen Drapery',
      rect: { x: 455, y: 302, w: 180, h: 180 },
      labelPos: { x: 545, y: 392 },
      category: 'bedroom',
    },
    {
      id: 'study',
      name: 'Private Executive Study',
      dimensions: '13\'0" × 11\'6"',
      areaSqFt: 150,
      finish: 'Acoustic Bronze Mesh & Walnut',
      rect: { x: 635, y: 162, w: 95, h: 320 },
      labelPos: { x: 682, y: 322 },
      category: 'study',
    },
    {
      id: 'balcony',
      name: 'Cantilevered Sunset Veranda',
      dimensions: '42\'0" × 8\'0"',
      areaSqFt: 336,
      finish: 'Burmese Teak & Plunge Reflection Edge',
      rect: { x: 75, y: 26, w: 560, h: 56 },
      labelPos: { x: 355, y: 55 },
      category: 'balcony',
    },
  ],
  D: [
    {
      id: 'living',
      name: 'Corner Living & Lounge',
      dimensions: '23\'6" × 16\'0"',
      areaSqFt: 376,
      finish: 'Warm Travertine Honed Tile',
      rect: { x: 95, y: 92, w: 315, h: 205 },
      labelPos: { x: 252, y: 194 },
      category: 'living',
    },
    {
      id: 'kitchen',
      name: 'Integrated Culinary Studio',
      dimensions: '13\'6" × 11\'0"',
      areaSqFt: 148,
      finish: 'Brushed Champagne Steel & Stone',
      rect: { x: 410, y: 92, w: 185, h: 135 },
      labelPos: { x: 502, y: 159 },
      category: 'kitchen',
    },
    {
      id: 'study',
      name: 'Architectural Library & Study',
      dimensions: '12\'0" × 10\'6"',
      areaSqFt: 126,
      finish: 'Walnut Built-in Shelving & Glass Partition',
      rect: { x: 595, y: 92, w: 115, h: 205 },
      labelPos: { x: 652, y: 194 },
      category: 'study',
    },
    {
      id: 'foyer',
      name: 'Private Entry Gallery',
      dimensions: '10\'6" × 7\'6"',
      areaSqFt: 79,
      finish: 'Obsidian Slate & Warm Sconces',
      rect: { x: 410, y: 227, w: 185, h: 70 },
      labelPos: { x: 502, y: 262 },
      category: 'foyer',
    },
    {
      id: 'master',
      name: 'Master Suite',
      dimensions: '17\'6" × 14\'0"',
      areaSqFt: 245,
      finish: 'European Oak & Acoustic Headboard',
      rect: { x: 95, y: 297, w: 245, h: 175 },
      labelPos: { x: 217, y: 384 },
      category: 'bedroom',
    },
    {
      id: 'master-bath',
      name: 'Spa Bathroom',
      dimensions: '11\'6" × 9\'0"',
      areaSqFt: 104,
      finish: 'Honed Statuario & Brushed Brass',
      rect: { x: 340, y: 297, w: 125, h: 175 },
      labelPos: { x: 402, y: 384 },
      category: 'bath',
    },
    {
      id: 'guest-bed',
      name: 'Bedroom 02',
      dimensions: '14\'6" × 12\'6"',
      areaSqFt: 181,
      finish: 'Warm Oak & Motorized Blinds',
      rect: { x: 465, y: 297, w: 245, h: 175 },
      labelPos: { x: 587, y: 384 },
      category: 'bedroom',
    },
    {
      id: 'balcony',
      name: 'Sky Deck Balcony',
      dimensions: '26\'0" × 6\'6"',
      areaSqFt: 169,
      finish: 'Teak Slats & Low-Iron Glass Rail',
      rect: { x: 95, y: 36, w: 410, h: 56 },
      labelPos: { x: 300, y: 65 },
      category: 'balcony',
    },
  ],
};

function getFloorTier(level: number): FloorSpec['tier'] {
  if (level <= 3) return 'Podium Residences';
  if (level <= 9) return 'Garden Terraces';
  if (level === 10) return 'Skybridge Suites';
  if (level <= 15) return 'Sky Residences';
  return 'Crown Penthouses';
}

function buildUnitsForFloor(level: number): UnitSpec[] {
  const isCrown = level >= 16;
  const isHigh = level >= 10;
  const elevationMultiplier = 1 + (level - 1) * 0.018;
  const formatCr = (base: number) => `₹${(base * elevationMultiplier).toFixed(2)} Cr`;

  // Deterministic availability pattern so users see realistic Available & Reserved inventory
  const statusA: UnitStatus = level % 5 === 0 ? 'Reserved' : 'Available';
  const statusB: UnitStatus = level % 3 === 0 ? 'Reserved' : 'Available';
  const statusC: UnitStatus = level % 4 === 0 ? 'Reserved' : 'Available';
  const statusD: UnitStatus = level % 6 === 0 ? 'Reserved' : 'Available';

  return [
    {
      id: `L${String(level).padStart(2, '0')}-A`,
      code: 'A',
      title: '3 Bed Corner Penthouse',
      subtitle: 'Tower A · North-East Dual Horizon · Private Lift Lobby',
      totalAreaSqFt: isCrown ? 3180 : 2850,
      carpetAreaSqFt: isCrown ? 2420 : 2165,
      builtUpAreaSqFt: isCrown ? 3180 : 2850,
      ceilingHeightFt: isCrown ? 12.5 : 11.5,
      facing: 'East-Northeast',
      bedrooms: 3,
      bathrooms: 3.5,
      balconies: '2 Wrap-Around',
      status: statusA,
      priceCrore: formatCr(isCrown ? 6.8 : 5.4),
      quadrant: { x: -4.2, z: -3.2, w: 7.4, d: 5.4 },
      accentColor: '#D4AF37',
      rooms: ROOM_TEMPLATES.A,
    },
    {
      id: `L${String(level).padStart(2, '0')}-B`,
      code: 'B',
      title: '2 Bed Park View',
      subtitle: level <= 14 ? 'Tower B · Central Water Court & Canopy Vista' : 'Tower A · Central Water Court & Canopy Vista',
      totalAreaSqFt: 2140,
      carpetAreaSqFt: 1630,
      builtUpAreaSqFt: 2140,
      ceilingHeightFt: isHigh ? 11.5 : 11.0,
      facing: 'East-Northeast',
      bedrooms: 2,
      bathrooms: 2.5,
      balconies: '1 Deep Veranda',
      status: statusB,
      priceCrore: formatCr(4.15),
      quadrant: { x: 4.2, z: -3.2, w: 7.4, d: 5.4 },
      accentColor: '#C5A24E',
      rooms: ROOM_TEMPLATES.B,
    },
    {
      id: `L${String(level).padStart(2, '0')}-C`,
      code: 'C',
      title: '3 Bed Skyline Residence',
      subtitle: 'Tower A · Double-Height Salon · Sunset Lake Axis',
      totalAreaSqFt: isCrown ? 3420 : 3090,
      carpetAreaSqFt: isCrown ? 2610 : 2350,
      builtUpAreaSqFt: isCrown ? 3420 : 3090,
      ceilingHeightFt: 11.5,
      facing: 'East-Northeast',
      bedrooms: 3,
      bathrooms: 4,
      balconies: '2 Cantilevered Decks',
      status: statusC,
      priceCrore: formatCr(isCrown ? 7.45 : 6.1),
      quadrant: { x: -4.2, z: 3.2, w: 7.4, d: 5.4 },
      accentColor: '#DFC163',
      rooms: ROOM_TEMPLATES.C,
    },
    {
      id: `L${String(level).padStart(2, '0')}-D`,
      code: 'D',
      title: '2 Bed + Study',
      subtitle: level <= 14 ? 'Tower B · Private Executive Library · Quiet West Wing' : 'Tower A · Private Executive Library · Quiet West Wing',
      totalAreaSqFt: 2380,
      carpetAreaSqFt: 1815,
      builtUpAreaSqFt: 2380,
      ceilingHeightFt: 11.5,
      facing: 'East-Northeast',
      bedrooms: 2,
      bathrooms: 2.5,
      balconies: '2 Corner Terraces',
      status: statusD,
      priceCrore: formatCr(4.65),
      quadrant: { x: 4.2, z: 3.2, w: 7.4, d: 5.4 },
      accentColor: '#B89738',
      rooms: ROOM_TEMPLATES.D,
    },
  ];
}

export const FLOORS: FloorSpec[] = Array.from({ length: 18 }, (_, index) => {
  const level = index + 1;
  const units = buildUnitsForFloor(level);
  const availableCount = units.filter((u) => u.status === 'Available').length;
  return {
    level,
    label: `Level ${String(level).padStart(2, '0')}`,
    tier: getFloorTier(level),
    elevationFt: 28 + (level - 1) * 13,
    towersActive: level <= 14 ? 'Both Towers' : 'Tower A Only',
    unitsCount: units.length,
    availableCount,
    units,
  };
});

export function getFloorByLevel(level: number): FloorSpec {
  return FLOORS.find((f) => f.level === level) ?? FLOORS[11];
}

export function getUnitById(level: number, unitId: string): UnitSpec {
  const floor = getFloorByLevel(level);
  return floor.units.find((u) => u.id === unitId) ?? floor.units[0];
}
