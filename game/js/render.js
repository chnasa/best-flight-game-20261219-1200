// render.js — pseudo-3D chase/cockpit renderer: sky, sea, heightfield isles, runway, rings, aircraft.
import { terrainHeight, terrainColor, RUNWAY, RINGS, VILLAGES, VOLCANOES, ERUPTION, eruptionState, eruptionBombs } from './world.js';
export const VIEW = { w: 1280, h: 480, focal: 640 };
export function makeCamera(p, cockpit) {
  const back = cockpit ? 0 : 150, up = cockpit ? 4 : 42;
  return { x: p.x - Math.sin(p.heading) * back, y: p.y + up, z: p.z - Math.cos(p.heading) * back,
    yaw: p.heading, pitch: p.pitch * 0.55 - (cockpit ? 0 : 0.06), roll: p.roll * (cockpit ? 0.85 : 0.35) };
}
export function project(cam, x, y, z) {
  let dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
  let X = dx * cy - dz * sy, Z = dx * sy + dz * cy;
  const sp = Math.sin(-cam.pitch), cp = Math.cos(-cam.pitch);
  let Y = dy * cp - Z * sp; Z = dy * sp + Z * cp;
  if (Z < 12) return null;
  let sx = VIEW.w / 2 + VIEW.focal * X / Z, syy = VIEW.h / 2 - VIEW.focal * Y / Z;
  const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
  const ox = sx - VIEW.w / 2, oy = syy - VIEW.h / 2;
  return { x: VIEW.w / 2 + ox * cr - oy * sr, y: VIEW.h / 2 + ox * sr + oy * cr, z: Z, s: VIEW.focal / Z };
}
function poly(ctx, pts, fill) { ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
export function drawSky(ctx, weather, p) {
  const dusk = weather.dusk;
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  if (weather.storm) { g.addColorStop(0, '#3d4257'); g.addColorStop(0.55, '#6b6470'); g.addColorStop(1, '#9a8a7a'); }
  else if (dusk) { g.addColorStop(0, '#2c3a6e'); g.addColorStop(0.5, '#b45a6e'); g.addColorStop(0.78, '#f2a65a'); g.addColorStop(1, '#ffd98a'); }
  else { g.addColorStop(0, '#3f7fbf'); g.addColorStop(0.55, '#87b5d6'); g.addColorStop(1, '#d9ecf2'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // sun + clouds (deterministic drift)
  const sunX = 1010 - p.heading * 160, sunY = dusk ? 300 : 86;
  ctx.fillStyle = dusk ? '#ffdf9e' : '#fff6d8'; ctx.beginPath(); ctx.arc(sunX, sunY, dusk ? 34 : 26, 0, 7); ctx.fill();
  ctx.fillStyle = weather.storm ? 'rgba(60,60,75,.55)' : 'rgba(255,255,255,.5)';
  for (let i = 0; i < 16; i++) {
    const cx = ((i * 331 + weather.t * (6 + i % 5)) % 1500) - 110, cyy = 26 + (i * 37) % 120, r = 13 + (i * 17) % 24;
    ctx.beginPath(); ctx.ellipse(cx, cyy, r * 1.9, r * 0.52, 0, 0, 7); ctx.fill();
  }
  if (weather.storm) { ctx.fillStyle = 'rgba(230,220,200,.5)'; for (let i = 0; i < 90; i++) { const x = (i * 173 + weather.t * 420) % 1280, y = (i * 97 + weather.t * 260) % 480; ctx.fillRect(x, y, 9, 2); } }
}
export function drawTerrain(ctx, cam, p, weather) {
  // sea
  const sea = ctx.createLinearGradient(0, 240, 0, 480);
  sea.addColorStop(0, weather.dusk ? '#31556e' : '#2e7fa8'); sea.addColorStop(1, weather.dusk ? '#1d3550' : '#1b5f86');
  ctx.fillStyle = sea; ctx.fillRect(0, 236, VIEW.w, VIEW.h - 236);
  const step = 200, range = 3700;
  const gx = Math.round(p.x / step) * step, gz = Math.round(p.z / step) * step;
  const quads = [];
  for (let ix = -range; ix < range; ix += step) for (let iz = -range; iz < range; iz += step) {
    const x = gx + ix, z = gz + iz;
    const c = project(cam, x + step / 2, 0, z + step / 2);
    if (!c || c.x < -260 || c.x > VIEW.w + 260 || c.y < -200 || c.y > VIEW.h + 320) continue;
    quads.push({ x, z, d: c.z });
  }
  quads.sort((a, b) => b.d - a.d);
  for (const q of quads) {
    const hs = [[q.x, q.z], [q.x + step, q.z], [q.x + step, q.z + step], [q.x, q.z + step]].map(([x, z]) => terrainHeight(x, z));
    const avg = (hs[0] + hs[1] + hs[2] + hs[3]) / 4;
    if (avg < -4) continue;
    const pts = [[q.x, q.z], [q.x + step, q.z], [q.x + step, q.z + step], [q.x, q.z + step]]
      .map(([x, z], i) => project(cam, x, Math.max(hs[i], -2), z));
    if (pts.some(v => !v)) continue;
    const slope = Math.max(...hs) - Math.min(...hs);
    ctx.globalAlpha = Math.max(0.35, 1 - q.d / 4200);
    poly(ctx, pts, terrainColor(avg, slope, weather.dusk));
    if (avg > 500) { ctx.fillStyle = 'rgba(255,120,40,.85)'; const c = pts[0]; ctx.beginPath(); ctx.arc((pts[0].x + pts[2].x) / 2, (pts[0].y + pts[2].y) / 2, Math.max(2, 900 / q.d), 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  drawRunway(ctx, cam); drawVillages(ctx, cam, weather); drawRings(ctx, cam, p, weather); drawThermals(ctx, cam, weather); drawEruption(ctx, cam, weather); drawRival(ctx, cam, weather);
}
function drawRunway(ctx, cam) {
  const hw = RUNWAY.width, hl = RUNWAY.length / 2, y = RUNWAY.elev + 1;
  const corners = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([dx, dz]) => project(cam, RUNWAY.x + dx, y, RUNWAY.z + dz));
  if (corners.some(v => !v)) return;
  poly(ctx, corners, '#33383f');
  ctx.strokeStyle = '#f5f0dc'; ctx.lineWidth = Math.max(1, corners[0].s * 2);
  for (let i = -4; i <= 4; i++) {
    const a = project(cam, RUNWAY.x, y + 0.5, RUNWAY.z + i * 95 - 26), b = project(cam, RUNWAY.x, y + 0.5, RUNWAY.z + i * 95 + 26);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
  for (let i = 0; i < 10; i++) { // edge lanterns, lit
    const z = RUNWAY.z - hl + i * (RUNWAY.length / 9);
    for (const dx of [-hw - 12, hw + 12]) { const q = project(cam, RUNWAY.x + dx, y + 7, z); if (q) { ctx.fillStyle = '#ffcf6e'; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.6, q.s * 3.2), 0, 7); ctx.fill(); } }
  }
  const label = project(cam, RUNWAY.x, y + 60, RUNWAY.z);
  if (label && label.z < 3200) { ctx.fillStyle = '#fff3cf'; ctx.font = `bold ${Math.max(11, label.s * 26)}px Georgia`; ctx.textAlign = 'center'; ctx.fillText('PORT SAFFRON · RWY 36', label.x, label.y); }
}
function drawVillages(ctx, cam, weather) {
  for (const v of VILLAGES) {
    const base = terrainHeight(v.x, v.z);
    for (let i = 0; i < 14; i++) {
      const hx = v.x + ((i * 137) % 260) - 130, hz = v.z + ((i * 211) % 260) - 130;
      const q = project(cam, hx, terrainHeight(hx, hz) + 16, hz);
      if (!q || q.z > 3400) continue;
      const s = Math.max(2, q.s * 20);
      ctx.fillStyle = i % 3 ? '#e8dcc0' : '#c96f4a'; ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s * 0.72);
      ctx.fillStyle = '#7a3b2e'; ctx.beginPath(); ctx.moveTo(q.x - s * 0.62, q.y - s / 2); ctx.lineTo(q.x, q.y - s * 1.05); ctx.lineTo(q.x + s * 0.62, q.y - s / 2); ctx.closePath(); ctx.fill();
      if (weather.dusk) { ctx.fillStyle = '#ffd76e'; ctx.fillRect(q.x - s * 0.18, q.y - s * 0.3, s * 0.16, s * 0.2); }
    }
    const q = project(cam, v.x, base + 95, v.z);
    if (q && q.z < 3000) { ctx.fillStyle = 'rgba(255,243,207,.95)'; ctx.font = `bold ${Math.max(10, q.s * 22)}px Georgia`; ctx.textAlign = 'center'; ctx.fillText(v.name, q.x, q.y); }
  }
}
function drawRings(ctx, cam, p, weather) {
  RINGS.forEach((r, i) => {
    const q = project(cam, r.x, r.y, r.z);
    if (!q || q.z > 4200 || q.z < 330) return;
    const rad = Math.max(4, q.s * 62);
    ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = Math.max(2, q.s * 7);
    ctx.beginPath(); ctx.ellipse(q.x, q.y, rad * 0.82, rad, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,150,.9)'; ctx.lineWidth = Math.max(1, q.s * 2.4);
    ctx.beginPath(); ctx.ellipse(q.x, q.y, rad * 0.66, rad * 0.82, 0, 0, 7); ctx.stroke();
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + weather.t; ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(q.x + Math.cos(a) * rad * 0.82, q.y + Math.sin(a) * rad, Math.max(1.4, q.s * 4), 0, 7); ctx.fill(); }
    ctx.fillStyle = '#fff3cf'; ctx.font = `bold ${Math.max(10, q.s * 24)}px Georgia`; ctx.textAlign = 'center';
    ctx.fillText('RING ' + (i + 1), q.x, q.y - rad - 8);
  });
}
export function drawPlaneChase(ctx, p, t) {
  const cx = VIEW.w / 2, cy = 352 + Math.sin(t * 2.1) * 3;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-p.roll * 0.82);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(0, 66, 150, 13, 0, 0, 7); ctx.fill();
  // wings (lantern-cream with ember tips)
  ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.moveTo(-215, 6); ctx.lineTo(-38, -14); ctx.lineTo(38, -14); ctx.lineTo(215, 6); ctx.lineTo(196, 24); ctx.lineTo(-196, 24); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c9502e'; ctx.fillRect(-215, 4, 42, 18); ctx.fillRect(173, 4, 42, 18);
  ctx.fillStyle = '#7a3b2e'; ctx.font = 'bold 17px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('EMBERWIND', -108, 20); ctx.fillText('MAIL · 07', 108, 20);
  // fuselage + tail
  ctx.fillStyle = '#a63d2a'; ctx.beginPath(); ctx.ellipse(0, 2, 34, 58, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c9502e'; ctx.beginPath(); ctx.ellipse(0, -18, 27, 40, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.moveTo(-72, 52); ctx.lineTo(72, 52); ctx.lineTo(52, 66); ctx.lineTo(-52, 66); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7a3b2e'; ctx.beginPath(); ctx.moveTo(-6, 34); ctx.lineTo(0, 6); ctx.lineTo(8, 34); ctx.lineTo(8, 62); ctx.lineTo(-6, 62); ctx.closePath(); ctx.fill();
  // canopy with pilot + lit instruments glow
  ctx.fillStyle = '#20303e'; ctx.beginPath(); ctx.ellipse(0, -22, 19, 27, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2c894'; ctx.beginPath(); ctx.arc(0, -30, 9, 0, 7); ctx.fill();
  ctx.fillStyle = '#5a3a22'; ctx.beginPath(); ctx.arc(0, -34, 10, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#ffd76e'; ctx.beginPath(); ctx.arc(-11, -8, 3.4, 0, 7); ctx.arc(0, -5, 3.4, 0, 7); ctx.arc(11, -8, 3.4, 0, 7); ctx.fill();
  // prop blur + nav lanterns
  ctx.strokeStyle = 'rgba(240,240,230,.55)'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(0, -58, 58, 10, Math.sin(t * 40) * 0.24, 0, 7); ctx.stroke();
  ctx.fillStyle = '#ff5a4e'; ctx.beginPath(); ctx.arc(-212, 12, 5, 0, 7); ctx.fill();
  ctx.fillStyle = '#5aff8a'; ctx.beginPath(); ctx.arc(212, 12, 5, 0, 7); ctx.fill();
  if (p.gear) { ctx.strokeStyle = '#222'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-26, 34); ctx.lineTo(-38, 58); ctx.moveTo(26, 34); ctx.lineTo(38, 58); ctx.stroke(); }
  ctx.restore();
}
export function drawCockpit(ctx, p, t) {
  // nose + prop
  ctx.fillStyle = '#a63d2a'; ctx.beginPath(); ctx.moveTo(520, 480); ctx.quadraticCurveTo(640, 300, 760, 480); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(245,245,235,.5)'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.ellipse(640, 322, 96, 15, Math.sin(t * 40) * 0.2, 0, 7); ctx.stroke();
  // dashboard
  ctx.fillStyle = '#241a12'; ctx.beginPath(); ctx.moveTo(90, 480); ctx.lineTo(170, 356); ctx.quadraticCurveTo(640, 318, 1110, 356); ctx.lineTo(1190, 480); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffb84d'; ctx.font = 'bold 19px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('EMBERWIND MAIL · 07 — INSTRUMENTS LIT', 640, 372);
  // windshield posts
  ctx.strokeStyle = '#241a12'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(120, 480); ctx.lineTo(300, 40); ctx.moveTo(1160, 480); ctx.lineTo(980, 40); ctx.stroke();
}
export { VOLCANOES };

export const THERMALS = VOLCANOES.map(v => ({ x: v.x, z: v.z, r: 420, lift: 14, name: v.name }));
function drawThermals(ctx, cam, weather) {
  for (const th of THERMALS) {
    const base = project(cam, th.x, 120, th.z), top = project(cam, th.x, 980, th.z);
    if (!base || !top || base.z > 4600) continue;
    const w = Math.max(6, base.s * th.r * 0.55);
    const g = ctx.createLinearGradient(0, top.y, 0, base.y);
    g.addColorStop(0, 'rgba(255,214,140,0)'); g.addColorStop(1, 'rgba(255,160,80,.34)');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(base.x - w, base.y); ctx.lineTo(top.x - w * 0.45, top.y); ctx.lineTo(top.x + w * 0.45, top.y); ctx.lineTo(base.x + w, base.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,233,168,.95)'; ctx.font = `bold ${Math.max(10, base.s * 24)}px Georgia`; ctx.textAlign = 'center';
    ctx.fillText('▲ THERMAL +' + th.lift + ' m/s', top.x, top.y - 6);
    for (let i = 0; i < 5; i++) { const f = ((weather.t * 0.22 + i / 5) % 1); const q = project(cam, th.x + Math.sin(weather.t + i * 2.2) * 130, 140 + f * 780, th.z); if (q) { ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.6, q.s * 5), 0, 7); ctx.fill(); } }
  }
}
function drawRival(ctx, cam, weather) {
  // Rival mail pilot circling Lantern Row — the post race is alive.
  const a = weather.t * 0.16, rx = -1500 + Math.cos(a) * 620, rz = 1500 + Math.sin(a) * 620, ry = 430 + Math.sin(weather.t * 0.8) * 26;
  const q = project(cam, rx, ry, rz);
  if (!q || q.z > 4200) return;
  const s = Math.max(5, q.s * 46);
  ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(Math.sin(a) * 0.5);
  ctx.fillStyle = '#31556e'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.32, s * 0.62, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#d9ecf2'; ctx.fillRect(-s * 1.5, -s * 0.16, s * 3, s * 0.3);
  ctx.fillStyle = '#ffb84d'; ctx.beginPath(); ctx.arc(0, -s * 0.2, s * 0.16, 0, 7); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#d9ecf2'; ctx.font = `bold ${Math.max(10, q.s * 22)}px Georgia`; ctx.textAlign = 'center';
  ctx.fillText('RIVAL POST — “MIRA”', q.x, q.y - s - 8);
}

// The eruption plume: a dark ash column with ember heart, rising sparks and
// arcing cinder bombs. Warning phase = smoke puffs + crater glow, so the
// player can plan the ride before the mountain blows.
function drawEruption(ctx, cam, weather) {
  const st = eruptionState(weather.t);
  const base = project(cam, ERUPTION.x, 566, ERUPTION.z);
  if (!base || base.z > 9000) return;
  if (st.phase === 'quiet') return;
  const top = project(cam, ERUPTION.x, ERUPTION.plumeTop, ERUPTION.z);
  if (!top) return;
  const wBase = Math.max(5, base.s * ERUPTION.plumeR * 0.62), wTop = Math.max(9, top.s * ERUPTION.plumeR * 1.05);
  if (st.phase === 'warning') {
    ctx.fillStyle = 'rgba(90,80,80,.5)';
    for (let i = 0; i < 6; i++) { const f = (weather.t * 0.3 + i / 6) % 1;
      const q = project(cam, ERUPTION.x + Math.sin(i * 2.4 + weather.t) * 90, 600 + f * 420, ERUPTION.z);
      if (q) { ctx.beginPath(); ctx.ellipse(q.x, q.y, Math.max(4, q.s * (70 + f * 130)), Math.max(3, q.s * (34 + f * 60)), 0, 0, 7); ctx.fill(); } }
    ctx.fillStyle = '#ff7a2e'; ctx.beginPath(); ctx.arc(base.x, base.y, Math.max(3, base.s * 60), 0, 7); ctx.fill();
    ctx.fillStyle = '#ffb84d'; ctx.font = `bold ${Math.max(11, base.s * 30)}px Georgia`; ctx.textAlign = 'center';
    ctx.fillText('⚠ MOUNT EMBERWIND RUMBLING — ERUPTION IN ' + st.left + 's', top.x, Math.max(96, top.y + 120));
    return;
  }
  // erupting: ash column, ember core, sparks, cinder bombs with splash telegraphs
  const g = ctx.createLinearGradient(0, top.y, 0, base.y);
  g.addColorStop(0, 'rgba(70,62,66,.88)'); g.addColorStop(0.6, 'rgba(96,74,66,.9)'); g.addColorStop(1, 'rgba(150,80,50,.92)');
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(base.x - wBase, base.y); ctx.lineTo(top.x - wTop, top.y); ctx.lineTo(top.x + wTop, top.y); ctx.lineTo(base.x + wBase, base.y); ctx.closePath(); ctx.fill();
  const core = ctx.createLinearGradient(0, top.y, 0, base.y);
  core.addColorStop(0, 'rgba(255,160,60,0)'); core.addColorStop(1, 'rgba(255,110,30,.75)');
  ctx.fillStyle = core; ctx.beginPath();
  ctx.moveTo(base.x - wBase * 0.42, base.y); ctx.lineTo(top.x - wTop * 0.3, top.y + (base.y - top.y) * 0.35);
  ctx.lineTo(top.x + wTop * 0.3, top.y + (base.y - top.y) * 0.35); ctx.lineTo(base.x + wBase * 0.42, base.y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(80,70,72,.85)'; ctx.beginPath(); ctx.ellipse(top.x, top.y, wTop * 1.25, Math.max(5, top.s * 90), 0, 0, 7); ctx.fill();
  for (let i = 0; i < 26; i++) { const f = (weather.t * 0.5 + i / 26) % 1;
    const q = project(cam, ERUPTION.x + Math.sin(i * 2.7 + weather.t * 2) * ERUPTION.plumeR * (0.25 + f * 0.6), 600 + f * 1000, ERUPTION.z + Math.cos(i * 1.9) * 160);
    if (q) { ctx.fillStyle = i % 3 ? '#ffd76e' : '#ff7a2e'; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.4, q.s * 6), 0, 7); ctx.fill(); } }
  for (const b of eruptionBombs(weather.t)) {
    const q = project(cam, b.x, b.y, b.z); if (!q) continue;
    ctx.strokeStyle = 'rgba(255,90,60,.8)'; ctx.lineWidth = 2;
    const splash = project(cam, b.x, terrainHeight(b.x, b.z) + 4, b.z);
    if (splash && b.f > 0.55) { ctx.beginPath(); ctx.ellipse(splash.x, splash.y, Math.max(3, splash.s * 90), Math.max(2, splash.s * 30), 0, 0, 7); ctx.stroke(); }
    ctx.fillStyle = '#ff5a2e'; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(2.2, q.s * 17), 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd76e'; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.2, q.s * 8), 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#ffb84d'; ctx.font = `bold ${Math.max(12, base.s * 34)}px Georgia`; ctx.textAlign = 'center';
  ctx.fillText('🌋 ERUPTION — RIDE THE PLUME +' + ERUPTION.lift + ' m/s', top.x, Math.max(92, top.y - 14));
}
