// missions.js — thirteen mail contracts over the Caldera Isles, plus free flight.
import { RINGS } from './world.js';
export const CONTRACTS = [
  { id: 1, name: 'First Post', goal: 'Thread 3 lantern rings', kind: 'rings', need: 3, pay: 40 },
  { id: 2, name: 'Kettle Cove Run', goal: 'Thread 5 lantern rings', kind: 'rings', need: 5, pay: 65 },
  { id: 3, name: 'Silk Arrival', goal: 'Land SILK or SMOOTH at Port Saffron', kind: 'landing', need: 1, pay: 80 },
  { id: 4, name: 'Lantern Row Letters', goal: 'Thread all 10 lantern rings', kind: 'rings', need: 10, pay: 150 },
  { id: 5, name: 'High Post', goal: 'Climb above 2,600 ft', kind: 'altitude', need: 2600, pay: 90 },
  { id: 6, name: 'Gullmarket Sprint', goal: 'Hold 190 kt for 8 seconds', kind: 'sprint', need: 8, pay: 110 },
  { id: 7, name: 'Ashford Mercy', goal: 'Land, then take off again', kind: 'touchgo', need: 1, pay: 120 },
  { id: 8, name: 'Ember Post Circuit', goal: 'Thread 10 rings, land SMOOTH+', kind: 'circuit', need: 10, pay: 220 },
  { id: 9, name: 'Storm Post', goal: 'Thread 4 rings in ash-storm gusts', kind: 'stormrings', need: 4, pay: 180 },
  { id: 10, name: 'Thrifty Tank', goal: 'Thread 6 rings, land with 55+ fuel', kind: 'thrifty', need: 6, pay: 200 },
  { id: 11, name: 'Caldera Rim', goal: 'Circle above 3,400 ft over Mount Emberwind', kind: 'altitude', need: 3400, pay: 240 },
  { id: 12, name: 'The Emberwind Run', goal: '10 rings + SILK landing, one sortie', kind: 'circuit', need: 10, pay: 400 },
  { id: 13, name: 'Plume Rider', goal: 'Ride the eruption plume 5 seconds', kind: 'plumeride', need: 5, pay: 260 },
];
export function newSortie() {
  return { ringsHit: new Set(), nextRing: 0, coins: 0, done: new Set(), banner: '', bannerT: 0,
    sprintT: 0, landedOnce: false, ember: 35, plumeRide: 0, plumeCoins: 0, log: ['Sortie started — Port Saffron tower wishes you fair winds.'] };
}
export function checkRings(s, p) {
  const events = [];
  RINGS.forEach((r, i) => {
    if (s.ringsHit.has(i)) return;
    const d = Math.hypot(p.x - r.x, p.y - r.y, p.z - r.z);
    if (d < 95) { s.ringsHit.add(i); s.coins += 15; s.ember = Math.min(100, s.ember + 25); events.push({ type: 'ring', index: i, total: s.ringsHit.size }); }
  });
  s.nextRing = RINGS.findIndex((r, i) => !s.ringsHit.has(i));
  return events;
}
export function checkContracts(s, p, weather) {
  const events = [];
  const feetNow = p.y * 3.28, kt = p.speed * 1.94;
  s.sprintT = kt >= 190 ? s.sprintT + 1 / 60 : 0;
  for (const c of CONTRACTS) {
    if (s.done.has(c.id)) continue;
    let ok = false;
    if (c.kind === 'rings') ok = s.ringsHit.size >= c.need;
    if (c.kind === 'stormrings') ok = weather.storm && s.ringsHit.size >= c.need;
    if (c.kind === 'altitude') ok = feetNow >= c.need;
    if (c.kind === 'sprint') ok = s.sprintT >= c.need;
    if (c.kind === 'landing') ok = p.lastLanding && ['SILK', 'SMOOTH'].includes(p.lastLanding.grade);
    if (c.kind === 'touchgo') ok = s.landedOnce && !p.landed && p.y > 120;
    if (c.kind === 'thrifty') ok = s.ringsHit.size >= c.need && p.landed && p.fuel >= 55;
    if (c.kind === 'plumeride') ok = (s.plumeRide || 0) >= c.need;
    if (c.kind === 'circuit') ok = s.ringsHit.size >= c.need && p.lastLanding && ['SILK', 'SMOOTH'].includes(p.lastLanding.grade);
    if (ok) { s.done.add(c.id); s.coins += c.pay; events.push({ type: 'contract', contract: c }); }
  }
  return events;
}
export function nextContract(s) { return CONTRACTS.find(c => !s.done.has(c.id)) || null; }

export const RANKS = [
  { at: 0, name: 'CADET', unlock: 'first contracts' }, { at: 150, name: 'POST RUNNER', unlock: 'parcel drops pay double near villages' },
  { at: 400, name: 'LANTERN PILOT', unlock: 'storm contracts open' }, { at: 800, name: 'CALDERA COURIER', unlock: 'golden rings +25' },
  { at: 1300, name: 'EMBERWIND ACE', unlock: 'the Emberwind Run finale' },
];
export function rankFor(s) { let r = RANKS[0], next = null; for (const x of RANKS) { if (s.coins >= x.at) r = x; else { next = x; break; } } return { rank: r, next }; }
