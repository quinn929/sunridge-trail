export const WORLD_RADIUS = 290;
export const WATER_LEVEL = 2.0;
export const RELIC_BONUS = 0.12;
export const AQUEDUCT_Z = 20;
export const AQUEDUCT_X_MIN = -14;
export const AQUEDUCT_X_MAX = 94;
export const AQUEDUCT_DECK_Y = 14.5;
export const AQUEDUCT_HALF_W = 4.9;

export const DAY_PALETTE = {
  skyTop: 0x2f78cf,
  skyMid: 0x76bceb,
  skyHorizon: 0xf7dcb0,
  fog: 0x9bc2de,
  sunColor: 0xfff2d6,
  cloudColor: 0xfffaf0,
  hemiSky: 0x9fd0ff,
  hemiGround: 0x8ea062,
};

export const DUSK_PALETTE = {
  skyTop: 0x1d2d5c,
  skyMid: 0x674e80,
  skyHorizon: 0xf49646,
  fog: 0x52577f,
  sunColor: 0xffb36b,
  cloudColor: 0xffb785,
  hemiSky: 0x7379b8,
  hemiGround: 0x4f4354,
};

export const DAWN_PALETTE = {
  skyTop: 0x2c68b8,
  skyMid: 0x86a8dc,
  skyHorizon: 0xffcb8c,
  fog: 0x9ab3d4,
  sunColor: 0xffe4ad,
  cloudColor: 0xfff1dc,
  hemiSky: 0xb6d2ff,
  hemiGround: 0x7d8a64,
};

export const WAYSTATION_POS = { x: -48, z: 86 };
export const WINDSAIL_START = { x: 96, z: -50 };
export const WINDSAIL_END = { x: 44, z: -92 };

export const LANDMARKS = [
  {
    id: 'waystation',
    name: 'Cliffside Wind Waystation',
    shortName: 'Waystation',
    x: -48,
    z: 86,
    radius: 16,
    hasBeacon: false,
    description: 'High limestone wind-gate overlooking the turquoise river bend, Sunspire Aqueduct, and Sunwake Valley.',
    color: '#ffd066',
  },
  {
    id: 'aqueduct',
    name: 'Sunspire Aqueduct',
    shortName: 'Aqueduct',
    x: 40,
    z: 20,
    beaconX: 98,
    beaconZ: 10,
    radius: 18,
    hasBeacon: true,
    unlockText: 'Tidal Ford Lantern Causeway Raised',
    description: 'Five towering terracotta arches carrying the main Solar Rover road straight over the emerald canyon.',
    color: '#3ad4e6',
  },
  {
    id: 'village',
    name: 'Sunwake Village',
    shortName: 'Village',
    x: 98,
    z: 54,
    beaconX: 94,
    beaconZ: 46,
    radius: 18,
    hasBeacon: true,
    unlockText: 'River Crossing Trade Flags Lit',
    description: 'Tiered whitewashed houses, terracotta roofs, belltower, and a turning giant waterwheel along the bay.',
    color: '#ff9658',
  },
  {
    id: 'windmills',
    name: 'Windmill Plateau',
    shortName: 'Windmills',
    x: 122,
    z: -34,
    beaconX: 108,
    beaconZ: -20,
    radius: 18,
    hasBeacon: true,
    unlockText: 'Wind-Sail Sky-Bridge Unlocked',
    description: 'Sun-bleached ridge crowned with three soaring Mediterranean windmills catching steady sea gales.',
    color: '#f7c94c',
  },
  {
    id: 'observatory',
    name: 'Copper Observatory',
    shortName: 'Observatory',
    x: 14,
    z: -126,
    beaconX: 14,
    beaconZ: -112,
    radius: 19,
    hasBeacon: true,
    unlockText: 'Star-Gate Meridian Aligned',
    description: 'Northern summit dome clad in patinated copper with rotating brass armillary rings.',
    color: '#57e3b6',
  },
  {
    id: 'lighthouse',
    name: 'Harbor Lighthouse',
    shortName: 'Lighthouse',
    x: -96,
    z: 146,
    beaconX: -84,
    beaconZ: 138,
    radius: 18,
    hasBeacon: true,
    unlockText: 'Harbor Sun-Lane Restored',
    description: 'Striped coastal beacon tower guarding the sunlit southern bay and moored sailboats.',
    color: '#ff6e5a',
  },
];

// 8 Field Relics: each grants +12% max stamina, stamina regen, max solar boost & boost regen.
// Relics 2, 3, and 4 sit directly along the Tidal Ford foot trail to make route choice meaningful.
export const RELICS = [
  { id: 'r_waystation', name: 'Waystation Sun-Dial', x: -34, z: 81, routeTag: 'Waystation' },
  { id: 'r_ford_west', name: 'Sandbar Compass', x: -6, z: 71, routeTag: 'Tidal Ford' },
  { id: 'r_ford_center', name: 'River-Pearl Shard', x: 14, z: 68, routeTag: 'Tidal Ford' },
  { id: 'r_ford_east', name: 'Miller Astrolabe', x: 46, z: 62, routeTag: 'Tidal Ford' },
  { id: 'r_village', name: 'Belltower Chime', x: 109, z: 42, routeTag: 'Village' },
  { id: 'r_windmills', name: 'Gale-Vane Core', x: 112, z: -28, routeTag: 'Windmills' },
  { id: 'r_gorge', name: 'Sky-Sail Prism', x: 38, z: -96, routeTag: 'Sky-Bridge Overlook' },
  { id: 'r_lighthouse', name: 'Sea-Glass Lens', x: -86, z: 134, routeTag: 'Harbor' },
];

// Functional Wind-Current Boost Rings positioned along the drivable Aqueduct Bridge Road.
export const WIND_RINGS = [
  { id: 'wr_descent', x: -33, z: 48, yaw: 0.44, yOffset: 3.1, boostSpeed: 16, maxCooldown: 6.0, label: 'Cliff Descent Ring' },
  { id: 'wr_bridge_w', x: 14, z: 20, yaw: Math.PI / 2, yOffset: 3.2, boostSpeed: 20, maxCooldown: 6.0, label: 'Aqueduct West Ring' },
  { id: 'wr_bridge_e', x: 66, z: 20, yaw: Math.PI / 2, yOffset: 3.2, boostSpeed: 20, maxCooldown: 6.0, label: 'Aqueduct East Ring' },
  { id: 'wr_village', x: 103, z: 36, yaw: 0.16, yOffset: 3.1, boostSpeed: 16, maxCooldown: 6.0, label: 'Village Approach Ring' },
  { id: 'wr_windmill', x: 115, z: -4, yaw: -0.25, yOffset: 3.1, boostSpeed: 18, maxCooldown: 6.0, label: 'Plateau Ascent Ring' },
  { id: 'wr_obs', x: 116, z: -134, yaw: -0.78, yOffset: 3.1, boostSpeed: 18, maxCooldown: 6.0, label: 'North Rim Ring' },
];

// Unified road graph splines (shared by terrain carving, route pathfinding, 3D ribbon, and map rendering).
export const BRIDGE_ROAD_PATHS = [
  {
    id: 'waystation_to_bridge',
    kind: 'bridge',
    points: [
      [-48, 86], [-41, 71], [-36, 56], [-30, 40], [-25, 26], [-18, 20], [-14, 20],
    ],
  },
  {
    id: 'aqueduct_center',
    kind: 'bridge',
    points: [
      [-14, 20], [14, 20], [40, 20], [66, 20], [94, 20],
    ],
  },
  {
    id: 'bridge_to_junction',
    kind: 'bridge',
    points: [
      [94, 20], [100, 16], [98, 10], [104, 12], [108, 14],
    ],
  },
  {
    id: 'junction_to_village',
    kind: 'bridge',
    points: [
      [108, 14], [105, 29], [101, 43], [94, 46], [98, 54],
    ],
  },
  {
    id: 'junction_to_windmills',
    kind: 'bridge',
    points: [
      [108, 14], [113, 0], [111, -11], [108, -20], [118, -27], [122, -34],
    ],
  },
  {
    id: 'windmills_to_observatory',
    kind: 'bridge',
    points: [
      [122, -34], [138, -66], [136, -102], [116, -134], [84, -150], [48, -146], [26, -130], [14, -112], [14, -126],
    ],
  },
  {
    id: 'waystation_to_lighthouse',
    kind: 'bridge',
    points: [
      [-48, 86], [-62, 102], [-76, 120], [-84, 138], [-96, 146],
    ],
  },
];

// Traversable foot trail + raised Tidal Sandbar stepping causeway (real land/stone path, never across deep water).
export const FORD_TRAIL_PATHS = [
  {
    id: 'waystation_to_ford',
    kind: 'ford',
    points: [
      [-48, 86], [-34, 81], [-20, 76], [-12, 72],
    ],
  },
  {
    id: 'tidal_ford_causeway',
    kind: 'ford',
    points: [
      [-12, 72], [-2, 70], [12, 68], [28, 66], [46, 62],
    ],
  },
  {
    id: 'ford_to_village',
    kind: 'ford',
    points: [
      [46, 62], [68, 59], [86, 56], [98, 54],
    ],
  },
  {
    id: 'ford_to_junction',
    kind: 'ford',
    points: [
      [46, 62], [66, 46], [86, 30], [105, 29], [108, 14],
    ],
  },
];

// Unlockable physical Wind-Sail Sky-Bridge across the northern gorge (usable once Windmill beacon or 3 beacons lit).
export const WINDSAIL_PATH = {
  id: 'windsail_crossing',
  kind: 'windsail',
  points: [
    [122, -34], [108, -20], [108, -42], [96, -50], [70, -72], [44, -92], [28, -102], [14, -112], [14, -126],
  ],
};

// Flat list of primary road polylines for terrain carving & map underlay.
export const ROAD_SEGMENTS = BRIDGE_ROAD_PATHS.map((p) => p.points);
export const FORD_SEGMENTS = FORD_TRAIL_PATHS.map((p) => p.points);
export const FORD_CAUSEWAY = [[-12, 72], [-2, 70], [12, 68], [28, 66], [46, 62]];

export function getLandmarkById(id) {
  return LANDMARKS.find((lm) => lm.id === id) || LANDMARKS[0];
}

export function getLandmarkTargetPos(lm) {
  if (!lm) return { x: WAYSTATION_POS.x, z: WAYSTATION_POS.z };
  if (lm.hasBeacon && lm.beaconX !== undefined && lm.beaconZ !== undefined) {
    return { x: lm.beaconX, z: lm.beaconZ };
  }
  return { x: lm.x, z: lm.z };
}
