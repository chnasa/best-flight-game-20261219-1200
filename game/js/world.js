// world.js — the Caldera Isles: seeded heightfield, volcano cones, runway, lantern rings.
export const WORLD = { size: 9000, seaLevel: 0 };
export const RUNWAY = { x: 0, z: -1400, heading: 0, length: 900, width: 46, elev: 14 };
export const VOLCANOES = [
  { x: -2100, z: 900, r: 1500, h: 620, name: 'Mount Cindervale' },
  { x: 2400, z: 2100, r: 1300, h: 520, name: 'Mount Lantern' },
  { x: 300, z: 3600, r: 1700, h: 700, name: 'Mount Emberwind' },
  { x: -3200, z: -2400, r: 1100, h: 430, name: 'Mount Ashen' },
  { x: 3400, z: -1800, r: 1200, h: 470, name: 'Mount Gullwing' },
];
export const VILLAGES = [
  { x: -700, z: -500, name: 'Port Saffron' }, { x: 900, z: 300, name: 'Kettle Cove' },
  { x: -1500, z: 1500, name: 'Lantern Row' }, { x: 1700, z: 1200, name: 'Gullmarket' },
  { x: 200, z: 2400, name: 'Ember Post' }, { x: -2600, z: -900, name: 'Ashford' },
];
export const RINGS = [
  { x: 0, y: 260, z: -200 }, { x: 650, y: 330, z: 500 }, { x: 1250, y: 420, z: 1250 },
  { x: 700, y: 520, z: 2050 }, { x: -250, y: 600, z: 2500 }, { x: -1150, y: 480, z: 1900 },
  { x: -1650, y: 360, z: 950 }, { x: -1100, y: 300, z: 150 }, { x: -450, y: 250, z: -650 },
  { x: 0, y: 190, z: -1050 },
];
function hash(ix, iz) { let n = (ix * 374761393 + iz * 668265263) | 0; n = (n ^ (n >> 13)) | 0; n = Math.imul(n, 1274126177); return ((n ^ (n >> 16)) >>> 0) / 4294967295; }
function smooth(t) { return t * t * (3 - 2 * t); }
export function valueNoise(x, z, scale) {
  const gx = x / scale, gz = z / scale, ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = smooth(gx - ix), fz = smooth(gz - iz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}
export function terrainHeight(x, z) {
  let h = -26 + valueNoise(x, z, 1500) * 70 + valueNoise(x, z, 520) * 46 + valueNoise(x, z, 190) * 18;
  for (const v of VOLCANOES) {
    const d = Math.hypot(x - v.x, z - v.z);
    if (d < v.r) { const t = 1 - d / v.r; h += v.h * t * t * (1.25 - 0.25 * t); if (d < v.r * 0.16) h -= v.h * 0.22 * (1 - d / (v.r * 0.16)); }
  }
  // Flatten the home island around Port Saffron and the runway strip.
  const home = Math.hypot(x, z + 700);
  if (home < 1500) { const t = smooth(Math.min(1, home / 1500)); h = 12 + (h - 12) * t; }
  const dx = Math.abs(x - RUNWAY.x), dz = Math.abs(z - RUNWAY.z);
  if (dx < 260 && dz < 720) { const t = smooth(Math.min(1, Math.max(dx / 260, dz / 720))); h = RUNWAY.elev + (h - RUNWAY.elev) * t; }
  return h;
}
export function terrainColor(h, slope, dusk) {
  if (h < 2) return dusk ? '#7d6a4a' : '#d9bd7f';            // sand
  if (h < 90) return dusk ? '#4c5d3a' : '#6f9a4e';          // grass
  if (h < 230) return dusk ? '#3d5238' : '#4e7d45';         // forest
  if (h < 420) return dusk ? '#5a4a42' : '#8a6f5c';         // rock
  if (h < 560) return dusk ? '#6e5a52' : '#a98a76';         // ash
  return dusk ? '#8d7d78' : '#e8e2d4';                      // pale summit
}
export function nearestVillage(x, z) {
  let best = VILLAGES[0], bd = 1e18;
  for (const v of VILLAGES) { const d = Math.hypot(x - v.x, z - v.z); if (d < bd) { bd = d; best = v; } }
  return { ...best, dist: bd };
}

// --- The eruption: Mount Emberwind is alive. Deterministic 90-second cycle:
// 0-55 quiet, 55-65 rumbling warning, 65-90 full eruption. The ash plume is a
// rideable elevator (+28 m/s, ember charging, coins per second) ringed by
// telegraphed cinder bombs. No other mail run asks you to surf a volcano.
export const ERUPTION = { x: 300, z: 3600, cycle: 90, warnAt: 55, eruptAt: 65, plumeR: 380, plumeTop: 1650, lift: 28 };
export function eruptionState(t) {
  const c = ((t % ERUPTION.cycle) + ERUPTION.cycle) % ERUPTION.cycle;
  if (c >= ERUPTION.eruptAt) return { phase: 'erupting', left: Math.ceil(ERUPTION.cycle - c), cycleT: c };
  if (c >= ERUPTION.warnAt) return { phase: 'warning', left: Math.ceil(ERUPTION.eruptAt - c), cycleT: c };
  return { phase: 'quiet', left: Math.ceil(ERUPTION.warnAt - c), cycleT: c };
}
// Cinder bombs arc out of the crater on seeded parabolas — same t, same bombs,
// so the render and the damage check always agree and a pilot can learn them.
export function eruptionBombs(t) {
  if (eruptionState(t).phase !== 'erupting') return [];
  const bombs = [];
  for (let i = 0; i < 7; i++) {
    const f = ((t * 0.45 + i / 7) % 1);                       // 0 at crater, 1 at splashdown
    const ang = i * 2.39996 + Math.floor(t / ERUPTION.cycle) * 1.7; // golden-angle spread, reshuffled per cycle
    const dist = 260 + (i % 3) * 190;
    bombs.push({ x: ERUPTION.x + Math.cos(ang) * dist * f, z: ERUPTION.z + Math.sin(ang) * dist * f,
      y: 640 + Math.sin(f * Math.PI) * 620 - f * f * 120, f });
  }
  return bombs;
}
// What the plume does to a plane at (p.x,p.y,p.z) at time t. Pure: unit-testable.
export function plumeEffect(p, t) {
  const st = eruptionState(t);
  const d = Math.hypot(p.x - ERUPTION.x, p.z - ERUPTION.z);
  const riding = st.phase === 'erupting' && d < ERUPTION.plumeR && p.y > 500 && p.y < ERUPTION.plumeTop;
  let cinder = false;
  if (st.phase === 'erupting') for (const b of eruptionBombs(t))
    if (Math.hypot(p.x - b.x, p.y - b.y, p.z - b.z) < 72) cinder = true;
  return { phase: st.phase, left: st.left, riding, lift: riding ? ERUPTION.lift : 0, cinder, dist: Math.round(d) };
}
