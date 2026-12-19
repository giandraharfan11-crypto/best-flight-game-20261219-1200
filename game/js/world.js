// World definition: islands, runway, lighthouse, rings, clouds, trees.
// Coordinates: x east, z north, y altitude in metres. Sea level is y=0.
import { makeRng, range } from "./rng.js";

export const RUNWAY = { x: 0, z: 0, heading: 0, length: 620, width: 46, elev: 14 };

export const ISLANDS = [
  { x: 0, z: 60, r: 560, h: 26, name: "Pulau Lentera", main: true },
  { x: -1500, z: 900, r: 520, h: 120, name: "Pulau Kala" },
  { x: 1450, z: 1250, r: 610, h: 170, name: "Gunung Senja" },
  { x: -900, z: 2500, r: 470, h: 80, name: "Pulau Rumbia" },
  { x: 1100, z: 2900, r: 540, h: 105, name: "Pulau Ombak" },
  { x: 60, z: 3900, r: 700, h: 210, name: "Gunung Pelita" },
  { x: -2300, z: -500, r: 430, h: 65, name: "Pulau Pasir" },
  { x: 2400, z: -350, r: 500, h: 90, name: "Pulau Karang" },
  { x: -2600, z: 2100, r: 560, h: 140, name: "Pulau Kabut" },
  { x: 2700, z: 2300, r: 480, h: 75, name: "Pulau Buih" },
];

export const LIGHTHOUSE = { x: 430, z: -330, h: 78 };

// Fishing village on the main island's east shore: warm window lights
// that switch on as dusk deepens.
export const VILLAGE = Array.from({ length: 26 }, (_, i) => ({
  x: 300 + (i % 6) * 34 + Math.sin(i * 2.7) * 16,
  z: -160 + Math.floor(i / 6) * 52 + Math.cos(i * 1.9) * 14,
  s: 9 + (i % 4) * 2.5,
}));

const RING_ROUTE = [
  [0, 150, 950], [-620, 210, 1550], [-1250, 260, 1150], [-720, 300, 2050],
  [120, 330, 2450], [980, 300, 2150], [1420, 360, 1450], [760, 280, 760],
  [180, 190, 420], [-360, 240, 2750], [520, 390, 3350], [-80, 300, 4250],
];

export function ringsForLevel(level) {
  const count = Math.min(RING_ROUTE.length, 5 + level * 2);
  return RING_ROUTE.slice(0, count).map(([x, y, z], i) => ({
    x, y, z, r: 58 - Math.min(16, level * 3), index: i, cleared: false,
  }));
}

export function groundHeight(x, z) {
  let best = 0;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d < isl.r) {
      const t = 1 - d / isl.r;
      const h = isl.main
        ? isl.h * Math.min(1, t * 3.2)
        : isl.h * Math.pow(t, 1.35);
      if (h > best) best = h;
    }
  }
  // Flatten the runway strip on the main island.
  if (Math.abs(x - RUNWAY.x) < RUNWAY.width * 1.5 &&
      Math.abs(z - RUNWAY.z) < RUNWAY.length * 0.62) {
    best = Math.min(best, RUNWAY.elev);
  }
  return best;
}

export function buildScatter(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const clouds = [];
  for (let i = 0; i < 90; i++) {
    clouds.push({
      x: range(rng, -4200, 4200), y: range(rng, 420, 780),
      z: range(rng, -1800, 5600), s: range(rng, 90, 300),
      tone: rng(),
    });
  }
  const trees = [];
  for (const isl of ISLANDS) {
    const n = isl.main ? 130 : 90;
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * isl.r * 0.82;
      const x = isl.x + Math.cos(a) * d;
      const z = isl.z + Math.sin(a) * d;
      if (isl.main && Math.abs(x) < 90 && Math.abs(z) < 420) continue;
      trees.push({ x, z, y: groundHeight(x, z), s: range(rng, 10, 24), tone: rng() });
    }
  }
  const boats = [];
  for (let i = 0; i < 14; i++) {
    boats.push({
      x: range(rng, -3200, 3200), z: range(rng, -1400, 4600),
      heading: rng() * Math.PI * 2, s: range(rng, 14, 26),
    });
  }
  return { clouds, trees, boats };
}

export const LEVELS = [
  { name: "Senja Pertama", wind: 2.5, fuel: 100, par: 150 },
  { name: "Angin Silang", wind: 5.5, fuel: 92, par: 210 },
  { name: "Cahaya Terakhir", wind: 8.5, fuel: 84, par: 280 },
  { name: "Malam Lentera", wind: 11, fuel: 78, par: 360 },
];
