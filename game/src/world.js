// The fixed geography of Ash Harbor: three islands, four landmarks, docks, beacons and
// the buoy route that stitches the water into one walkable, rowable open world.

export const WORLD = {
  w: 1800,
  h: 1100,
  viewW: 1280,
  viewH: 720,
};

export const ISLANDS = [
  {
    id: 'lamp-quay',
    name: 'Lamp Quay',
    cx: 430,
    cy: 720,
    rx: 285,
    ry: 175,
    seed: 11,
    grass: '#1c332d',
    moss: '#28483b',
    sand: '#6e6a52',
  },
  {
    id: 'bell-tower',
    name: 'Bell Tower Isle',
    cx: 900,
    cy: 290,
    rx: 235,
    ry: 150,
    seed: 29,
    grass: '#1b302d',
    moss: '#254338',
    sand: '#686752',
  },
  {
    id: 'kelp-market',
    name: 'Kelp Market Isle',
    cx: 1350,
    cy: 790,
    rx: 270,
    ry: 180,
    seed: 47,
    grass: '#1d342e',
    moss: '#2a4a3b',
    sand: '#716c53',
  },
];

export const LANDMARKS = [
  {
    id: 'lamp-quay',
    name: 'Lamp Quay',
    short: 'Lamp Quay',
    x: 468,
    y: 762,
    island: 'lamp-quay',
    order: 1,
    blurb: 'Warden post and the first mooring lamps',
  },
  {
    id: 'bell-tower',
    name: 'Broken Bell Tower',
    short: 'Bell Tower',
    x: 950,
    y: 274,
    island: 'bell-tower',
    order: 2,
    blurb: 'Its cracked belfry still leans over the north channel',
  },
  {
    id: 'kelp-market',
    name: 'Kelp Market',
    short: 'Kelp Market',
    x: 1430,
    y: 786,
    island: 'kelp-market',
    order: 3,
    blurb: 'Striped awnings, drying racks and night traders',
  },
  {
    id: 'tide-gate',
    name: 'Tide Gate',
    short: 'Tide Gate',
    x: 1510,
    y: 688,
    island: 'kelp-market',
    order: 4,
    blurb: 'The iron sluice that holds the eastern swell',
  },
];

export const DOCKS = [
  {
    id: 'lamp-quay',
    label: 'Lamp Quay dock',
    island: 'lamp-quay',
    pier: { x: 650, y: 638 },
    water: { x: 716, y: 592 },
    angle: -0.42,
    length: 96,
  },
  {
    id: 'bell-tower',
    label: 'Bell Tower landing',
    island: 'bell-tower',
    pier: { x: 758, y: 396 },
    water: { x: 704, y: 456 },
    angle: -2.25,
    length: 92,
  },
  {
    id: 'kelp-market',
    label: 'Kelp Market pier',
    island: 'kelp-market',
    pier: { x: 1116, y: 722 },
    water: { x: 1056, y: 688 },
    angle: 2.85,
    length: 98,
  },
];

export const BEACONS = [
  {
    id: 'beacon-quay',
    name: 'Quay Beacon',
    short: 'Beacon I',
    index: 0,
    x: 338,
    y: 656,
    island: 'lamp-quay',
  },
  {
    id: 'beacon-bell',
    name: 'Bell Beacon',
    short: 'Beacon II',
    index: 1,
    x: 1060,
    y: 320,
    island: 'bell-tower',
  },
  {
    id: 'beacon-kelp',
    name: 'Kelp Beacon',
    short: 'Beacon III',
    index: 2,
    x: 1308,
    y: 842,
    island: 'kelp-market',
  },
];

// Dotted footpaths etched into each island, joining docks, landmarks and beacons.
export const ISLAND_TRAILS = [
  [
    { x: 650, y: 638 },
    { x: 574, y: 688 },
    { x: 510, y: 730 },
    { x: 468, y: 762 },
    { x: 400, y: 716 },
    { x: 338, y: 656 },
  ],
  [
    { x: 758, y: 396 },
    { x: 844, y: 350 },
    { x: 950, y: 274 },
    { x: 1006, y: 300 },
    { x: 1060, y: 320 },
  ],
  [
    { x: 1116, y: 722 },
    { x: 1250, y: 748 },
    { x: 1430, y: 786 },
    { x: 1308, y: 842 },
    { x: 1410, y: 760 },
    { x: 1510, y: 688 },
  ],
];

// Lamps floating in the channels. Each chain is a navigable ribbon between two docks.
export const BUOY_ROUTES = [
  [
    { x: 736, y: 584 },
    { x: 782, y: 552 },
    { x: 820, y: 512 },
    { x: 824, y: 476 },
    { x: 784, y: 458 },
    { x: 724, y: 458 },
  ],
  [
    { x: 728, y: 488 },
    { x: 800, y: 512 },
    { x: 888, y: 520 },
    { x: 972, y: 550 },
    { x: 1028, y: 606 },
    { x: 1052, y: 676 },
  ],
];

// The chart's walking/boating route, landmark to landmark, passing through each mooring.
export const CHART_ROUTE = [
  { x: 468, y: 762, label: 'Lamp Quay' },
  { x: 650, y: 638 },
  { x: 716, y: 592 },
  { x: 800, y: 512 },
  { x: 704, y: 456 },
  { x: 758, y: 396 },
  { x: 950, y: 274, label: 'Broken Bell Tower' },
  { x: 1060, y: 320 },
  { x: 758, y: 396 },
  { x: 704, y: 456 },
  { x: 800, y: 512 },
  { x: 972, y: 550 },
  { x: 1056, y: 688 },
  { x: 1116, y: 722 },
  { x: 1430, y: 786, label: 'Kelp Market' },
  { x: 1308, y: 842 },
  { x: 1510, y: 688, label: 'Tide Gate' },
];

export function islandContaining(x, y, margin = 1) {
  for (const isle of ISLANDS) {
    const dx = (x - isle.cx) / isle.rx;
    const dy = (y - isle.cy) / isle.ry;
    if (dx * dx + dy * dy <= margin) return isle;
  }
  return null;
}

export function isWater(x, y, margin = 1.025) {
  if (x < 26 || y < 26 || x > WORLD.w - 26 || y > WORLD.h - 26) return false;
  return !islandContaining(x, y, margin);
}

export function edgeRadius(isle, angle) {
  // Gives each island a hand-cut, uneven coastline while keeping collisions elliptical.
  return 1 + 0.045 * Math.sin(angle * 3 + isle.seed) + 0.03 * Math.sin(angle * 5 + isle.seed * 1.7);
}

export function updateWorldClock(state, dt) {
  state.time += dt;
}
