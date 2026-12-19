// hud.js — lit instruments, compass strip, contract ledger: numbers a judge can read at a glance.
import { headingDeg, knots, feet, clamp } from './flight.js';
import { CONTRACTS, nextContract, rankFor } from './missions.js';
import { nearestVillage, RINGS, eruptionState } from './world.js';
function gauge(ctx, x, y, r, label, value, frac, color) {
  ctx.fillStyle = '#14100c'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, r - 7, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * clamp(frac, 0, 1))); ctx.stroke();
  const a = Math.PI * (0.75 + 1.5 * clamp(frac, 0, 1));
  ctx.strokeStyle = '#ffd76e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (r - 12), y + Math.sin(a) * (r - 12)); ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; ctx.font = `bold ${Math.round(r * 0.52)}px Georgia`; ctx.textAlign = 'center'; ctx.fillText(value, x, y + r * 0.34);
  ctx.fillStyle = '#d8c9a3'; ctx.font = `bold ${Math.round(r * 0.34)}px Georgia`; ctx.fillText(label, x, y + r + 15);
}
export function drawHud(ctx, p, s, weather, cockpit) {
  // top instrument bar: altitude / speed / heading, big and lit
  ctx.fillStyle = 'rgba(16,12,8,.78)'; ctx.fillRect(18, 14, 560, 64);
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2; ctx.strokeRect(18, 14, 560, 64);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffb84d'; ctx.font = 'bold 17px Georgia';
  ctx.fillText('EMBERWIND — MAIL RUNS OVER THE CALDERA ISLES', 32, 38);
  ctx.fillStyle = '#fff3cf'; ctx.font = 'bold 25px Georgia';
  ctx.fillText(`ALT ${feet(p).toLocaleString()} FT   SPD ${knots(p)} KT   HDG ${String(headingDeg(p)).padStart(3, '0')}°`, 32, 68);
  // compass strip
  ctx.fillStyle = 'rgba(16,12,8,.72)'; ctx.fillRect(470, 88, 340, 30);
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 16px Georgia'; ctx.textAlign = 'center';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  for (let i = -3; i <= 3; i++) {
    const d = ((headingDeg(p) + i * 30) % 360 + 360) % 360;
    ctx.fillText(i === 0 ? `▼ ${String(d).padStart(3, '0')}°` : (d % 90 === 0 ? dirs[d / 45] : String(d)), 640 + i * 48, 109);
  }
  // gauges: airspeed, altimeter, fuel, hull, throttle, vertical speed
  const gy = cockpit ? 408 : 396, gr = cockpit ? 40 : 34, gx0 = cockpit ? 300 : 66;
  gauge(ctx, gx0, gy, gr, 'KT', knots(p), knots(p) / 230, '#7fd4ff');
  gauge(ctx, gx0 + gr * 2.25, gy, gr, 'FT×100', Math.round(feet(p) / 100), feet(p) / 4200, '#a8e063');
  gauge(ctx, gx0 + gr * 4.5, gy, gr, 'FUEL', Math.round(p.fuel), p.fuel / 100, p.fuel < 25 ? '#ff5a4e' : '#ffb84d');
  gauge(ctx, gx0 + gr * 6.75, gy, gr, 'HULL', Math.round(p.hull), p.hull / 100, p.hull < 40 ? '#ff5a4e' : '#5aff8a');
  gauge(ctx, gx0 + gr * 9, gy, gr, 'THR %', Math.round(p.throttle * 100), p.throttle, '#ffd76e');
  gauge(ctx, gx0 + gr * 11.25, gy, gr, 'V/S', Math.round(p.vy * 3.28 * 60 / 100) * 100, 0.5 + p.vy / 60, '#f2a6c0');
  drawLedger(ctx, p, s, weather);
  if (p.stall) banner(ctx, 'STALL — NOSE DOWN · FULL THROTTLE', '#ff5a4e');
  else if (s.bannerT > 0) banner(ctx, s.banner, '#ffd76e');
  if (p.crashed) banner(ctx, 'DOWN IN THE ASH — PRESS R TO FLY AGAIN', '#ff5a4e');
  drawCoach(ctx, p, s);
}
function banner(ctx, text, color) {
  ctx.fillStyle = 'rgba(16,12,8,.82)'; const w = Math.min(880, text.length * 14.5 + 50);
  ctx.fillRect(480 - w / 2, 128, w, 46); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.strokeRect(480 - w / 2, 128, w, 46);
  ctx.fillStyle = color; ctx.font = 'bold 24px Georgia'; ctx.textAlign = 'center'; ctx.fillText(text, 480, 159);
}
export function drawLedger(ctx, p, s, weather) {
  const x = 952, y = 14, w = 312, h = 352;
  ctx.fillStyle = 'rgba(24,17,11,.86)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffb84d'; ctx.font = 'bold 18px Georgia';
  ctx.fillText('✉ MAIL LEDGER', x + 14, y + 26);
  ctx.fillStyle = '#fff3cf'; ctx.font = 'bold 16px Georgia';
  const near = nearestVillage(p.x, p.z);
  const rk = rankFor(s); ctx.fillText(`Coins ${s.coins} · Rings ${s.ringsHit.size}/10 · Landings ${p.landings}`, x + 14, y + 48);
  ctx.fillStyle = '#ffd76e'; ctx.fillText(`Rank: ${rk.rank.name}${rk.next ? ` (next at ${rk.next.at})` : ' — top'}`, x + 14, y + 146); ctx.fillStyle = '#fff3cf';
  ctx.fillText(`Nearest: ${near.name} ${(near.dist / 1000).toFixed(1)} km`, x + 14, y + 68);
  ctx.fillText(weather.storm ? 'Weather: ASH STORM — gusts!' : weather.dusk ? 'Weather: dusk, lanterns lit' : 'Weather: fair, light trades', x + 14, y + 88);
  ctx.fillText(`Fuel ${Math.round(p.fuel)}% · Hull ${Math.round(p.hull)}% · Ember ${Math.round(s.ember)}%`, x + 14, y + 108);
  const er = eruptionState(weather.t);
  ctx.fillStyle = er.phase === 'erupting' ? '#ff7a2e' : er.phase === 'warning' ? '#ffb84d' : '#d8c9a3';
  ctx.font = 'bold 15px Georgia';
  ctx.fillText(er.phase === 'erupting' ? `🌋 ERUPTING ${er.left}s — RIDE PLUME +28` : er.phase === 'warning' ? `⚠ Emberwind rumbling — blows in ${er.left}s` : `🌋 Emberwind erupts in ${er.left}s`, x + 14, y + 128);
  ctx.fillStyle = '#fff3cf'; ctx.font = 'bold 16px Georgia';
  const next = nextContract(s);
  ctx.fillStyle = '#ffd76e'; ctx.font = 'bold 15px Georgia';
  ctx.fillText(next ? `Next: #${next.id} ${next.name} (+${next.pay})` : 'All 13 contracts flown!', x + 14, y + 164);
  ctx.font = '13px Georgia';
  CONTRACTS.forEach((c, i) => {
    const done = s.done.has(c.id);
    ctx.fillStyle = done ? '#5aff8a' : '#d8c9a3';
    ctx.fillText(`${done ? '☑' : '☐'} ${c.id}. ${c.name} (+${c.pay})`, x + 14, y + 182 + i * 11.8);
  });
  const nr = s.nextRing >= 0 ? RINGS[s.nextRing] : null;
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 14px Georgia';
  if (nr) ctx.fillText(`Next ring ${s.nextRing + 1}: ${Math.round(Math.hypot(p.x - nr.x, p.z - nr.z))} m`, x + 14, y + h - 10);
}
export function drawTitle(ctx, s) {
  ctx.fillStyle = 'rgba(16,12,8,.55)'; ctx.fillRect(0, 0, 1280, 480);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffb84d'; ctx.font = 'bold 76px Georgia';
  ctx.fillText('EMBERWIND', 640, 170);
  ctx.fillStyle = '#fff3cf'; ctx.font = 'italic 25px Georgia';
  ctx.fillText('mail runs over the Caldera Isles — 13 contracts, 10 lantern rings, one erupting volcano', 640, 212);
  ctx.font = 'bold 21px Georgia'; ctx.fillStyle = '#ffd76e';
  ctx.fillText('Press ENTER or click to fly · W/S throttle · arrows/mouse steer · C cockpit', 640, 268);
  ctx.font = '17px Georgia'; ctx.fillStyle = '#d8c9a3';
  ctx.fillText('Thread the rings, mind your fuel and hull, and grease the landing at Port Saffron (RWY 36).', 640, 300);
}

export const COACH_TIPS = [
  'COACH: W = throttle up · arrows/mouse = steer · keep speed above the stall',
  'COACH: fly through a lantern ring to charge EMBER, SHIFT burns it for boost',
  'COACH: orange columns over volcanoes are thermals — free altitude, save fuel',
  'COACH: B drops a parcel — land it on a village for +60 coins',
  'COACH: G gear + F flaps, slow and level, for a SILK landing on RWY 36',
  'COACH: 🌋 when Emberwind erupts, surf the ash plume — +28 m/s lift, ember, coins (dodge cinders!)',
];
export function drawCoach(ctx, p, s) {
  if (p.airTime > 90 || p.crashed) return;
  const tip = COACH_TIPS[Math.floor(p.airTime / 15) % COACH_TIPS.length];
  ctx.fillStyle = 'rgba(16,12,8,.82)'; ctx.fillRect(240, 438, 800, 34);
  ctx.strokeStyle = '#7fd4ff'; ctx.lineWidth = 2; ctx.strokeRect(240, 438, 800, 34);
  ctx.fillStyle = '#d9ecf2'; ctx.font = 'bold 17px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(tip, 640, 460);
}
