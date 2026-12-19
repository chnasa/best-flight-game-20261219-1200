// main.js — Emberwind game loop: input (keyboard + mouse), weather, events, screenshot scenes.
import { newPlane, stepFlight } from './flight.js';
import { newSortie, checkRings, checkContracts } from './missions.js';
import { makeCamera, drawSky, drawTerrain, drawPlaneChase, drawCockpit, THERMALS, project } from './render.js';
import { nearestVillage, plumeEffect, eruptionState } from './world.js';
import { drawHud, drawTitle } from './hud.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('sky'), ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const scene = params.get('scene');
let plane = newPlane(), sortie = newSortie(), cockpit = false, started = !!scene;
const weather = { t: 0, dusk: false, storm: false, gust: 0, lift: 0 };
const audio = makeAudio();
const keys = {}, mouse = { x: 0.5, y: 0.5, active: false };

function setScene(name) {
  plane = newPlane(); sortie = newSortie();
  if (name === 'cover') { Object.assign(plane, { x: -160, y: 250, z: -2150, heading: 0.07, pitch: 0.03, roll: -0.28, speed: 74, throttle: 0.78, fuel: 86, hull: 100 });
    sortie.ringsHit = new Set([0, 1, 2]); sortie.coins = 185; sortie.done = new Set([1]); sortie.banner = 'RING 3 THREADED — +15 COINS'; sortie.bannerT = 3; weather.dusk = false; weather.t = 72; }
  if (name === 'cockpit') { Object.assign(plane, { x: 420, y: 430, z: 700, heading: 0.55, pitch: 0.05, roll: 0.34, speed: 82, throttle: 0.84, fuel: 72, hull: 94 });
    sortie.ringsHit = new Set([0, 1, 2, 3]); sortie.coins = 320; sortie.done = new Set([1, 2]); cockpit = true; weather.dusk = true; }
  if (name === 'landing') { Object.assign(plane, { x: 18, y: 120, z: -2450, heading: 0.01, pitch: -0.06, roll: 0.05, speed: 52, throttle: 0.42, fuel: 48, hull: 100, gear: true, flaps: true });
    sortie.ringsHit = new Set([0, 1, 2, 3, 4, 5]); sortie.coins = 540; sortie.done = new Set([1, 2, 3]);
    sortie.banner = 'FINAL — RWY 36 · GEAR DOWN · FLAPS SET'; sortie.bannerT = 3; }
  if (name === 'storm') { Object.assign(plane, { x: -420, y: 820, z: 2620, heading: 0.62, pitch: 0.1, roll: -0.42, speed: 88, throttle: 0.92, fuel: 39, hull: 81, vy: 16, airTime: 82 });
    sortie.ringsHit = new Set([0, 1, 2, 3, 4, 5, 6]); sortie.coins = 1150; sortie.done = new Set([1, 2, 3, 5, 9, 13]); sortie.plumeRide = 6.4; sortie.ember = 96;
    sortie.banner = '🌋 PLUME RIDE +28 m/s — DODGE CINDERS'; sortie.bannerT = 3; weather.storm = true; weather.dusk = true; weather.t = 72; }
  if (!weather.t) weather.t = 12.5;
}
if (scene) setScene(scene);

addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true; audio.unlock();
  if (e.key === 'Enter') started = true;
  if (e.key.toLowerCase() === 'c') cockpit = !cockpit;
  if (e.key.toLowerCase() === 'f') plane.flaps = !plane.flaps;
  if (e.key.toLowerCase() === 'g') plane.gear = !plane.gear;
  if (e.key.toLowerCase() === 'm') audio.toggleMute();
  if (e.key.toLowerCase() === 'b' && started && !parcel) { parcel = { x: plane.x, y: plane.y - 6, z: plane.z, vy: 0 }; sortie.banner = 'PARCEL AWAY — AIM FOR A VILLAGE'; sortie.bannerT = 2.5; }
  if (e.key.toLowerCase() === 'r') { plane = newPlane(); sortie = newSortie(); }
  if (['ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
});
addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
canvas.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); mouse.x = (e.clientX - r.left) / r.width; mouse.y = (e.clientY - r.top) / r.height; mouse.active = true; });
canvas.addEventListener('pointerdown', () => { started = true; audio.unlock(); });

function readInput() {
  const input = { throttle: 0, pitch: 0, roll: 0, brake: !!keys[' '] };
  if (keys['w']) input.throttle += 1; if (keys['s']) input.throttle -= 1;
  if (keys['arrowleft'] || keys['a']) input.roll -= 1; if (keys['arrowright'] || keys['d']) input.roll += 1;
  if (keys['arrowup']) input.pitch += 1; if (keys['arrowdown']) input.pitch -= 1;
  if (mouse.active && started && !scene) { input.roll += (mouse.x - 0.5) * 1.7; input.pitch += (0.5 - mouse.y) * 1.15; }
  input.roll = Math.max(-1, Math.min(1, input.roll)); input.pitch = Math.max(-1, Math.min(1, input.pitch));
  return input;
}
function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'ring') { sortie.banner = `RING ${e.index + 1} THREADED — ${e.total}/10 · +15 COINS`; sortie.bannerT = 3; audio.ring(); }
    if (e.type === 'contract') { sortie.banner = `CONTRACT #${e.contract.id} ${e.contract.name.toUpperCase()} COMPLETE +${e.contract.pay}`; sortie.bannerT = 4; audio.contract(); }
    if (e.type === 'landing') { sortie.landedOnce = true; sortie.banner = `${e.grade} LANDING — sink ${e.sink.toFixed(1)} m/s at Port Saffron`; sortie.bannerT = 4; audio.thump(e.grade === 'FIRM'); }
    if (e.type === 'takeoff') { sortie.banner = 'AIRBORNE AGAIN — THE POST MUST GO THROUGH'; sortie.bannerT = 3; }
    if (e.type === 'crash') { sortie.banner = 'CRASH — THE ASH CLAIMS ANOTHER MAILBAG'; sortie.bannerT = 5; audio.crash(); }
  }
}
let last = performance.now(), stallBeep = 0, parcel = null, lastPhase = 'quiet', lastCinder = -9;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (started && !scene) {
    weather.t += dt;
    const cycle = weather.t % 240; weather.dusk = cycle > 150; weather.storm = cycle > 195;
    weather.gust = weather.storm ? 16 : 4; weather.lift = weather.storm ? Math.sin(weather.t * 1.7) * 5 : Math.sin(weather.t * 0.9) * 1.2;
    for (const th of THERMALS) if (Math.hypot(plane.x - th.x, plane.z - th.z) < th.r && plane.y < 980) { weather.lift += th.lift; if (sortie.bannerT <= 0) { sortie.banner = 'THERMAL LIFT +' + th.lift + ' m/s — FREE ALTITUDE'; sortie.bannerT = 1.6; } }
    const plume = plumeEffect(plane, weather.t);
    if (plume.phase !== lastPhase) {
      if (plume.phase === 'warning') { sortie.banner = '⚠ MOUNT EMBERWIND RUMBLING — ERUPTION IN ' + plume.left + 's'; sortie.bannerT = 3.5; }
      if (plume.phase === 'erupting') { sortie.banner = '🌋 ERUPTION! RIDE THE PLUME +28 m/s — DODGE CINDERS'; sortie.bannerT = 4; audio.eruption(); }
      lastPhase = plume.phase;
    }
    if (plume.riding && !plane.landed) {
      weather.lift += plume.lift; sortie.plumeRide += dt; sortie.ember = Math.min(100, sortie.ember + dt * 30);
      sortie.plumeCoins += dt;
      if (sortie.plumeCoins >= 1) { sortie.plumeCoins -= 1; sortie.coins += 10; sortie.banner = '🌋 PLUME RIDE +10 COINS — EMBER CHARGING'; sortie.bannerT = 1.4; }
    }
    if (plume.cinder && weather.t - lastCinder > 2) { lastCinder = weather.t; plane.hull = Math.max(0, plane.hull - 8);
      sortie.banner = 'CINDER HIT — HULL -8 · LEAVE THE BOMB ARCS'; sortie.bannerT = 2.5; audio.thump(true); }
    if (parcel) { parcel.vy = Math.max(parcel.vy - 22 * dt, -16); parcel.y += parcel.vy * dt; parcel.x += Math.sin(plane.heading) * 8 * dt;
      if (parcel.y <= 24) { const v = nearestVillage(parcel.x, parcel.z); const hit = v.dist < 330; if (hit) sortie.coins += 60;
        sortie.banner = hit ? `PARCEL DELIVERED TO ${v.name.toUpperCase()} +60 COINS` : 'PARCEL IN THE SEA — AIM FOR A VILLAGE'; sortie.bannerT = 3.5; parcel = null; } }
    if ((keys['shift']) && sortie.ember > 0 && !plane.landed) { sortie.ember = Math.max(0, sortie.ember - dt * 26); plane.speed = Math.min(118, plane.speed + dt * 22); if (sortie.bannerT <= 0) { sortie.banner = 'EMBER BURN — LANTERN WIND BOOST'; sortie.bannerT = 1.2; } }
    const events = stepFlight(plane, readInput(), dt, weather);
    events.push(...checkRings(sortie, plane), ...checkContracts(sortie, plane, weather));
    handleEvents(events);
    if (sortie.bannerT > 0) sortie.bannerT -= dt;
    if (plane.stall && now - stallBeep > 700) { audio.stall(); stallBeep = now; }
    audio.engine(plane.throttle, plane.speed);
  }
  const cam = makeCamera(plane, cockpit);
  drawSky(ctx, weather, plane);
  drawTerrain(ctx, cam, plane, weather);
  if (parcel) { const q = project(cam, parcel.x, parcel.y, parcel.z); if (q) { ctx.fillStyle = '#c96f4a'; ctx.fillRect(q.x - 9, q.y, 18, 14); ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q.x, q.y - 4, 15, Math.PI, 0); ctx.stroke(); } }
  if (cockpit) drawCockpit(ctx, plane, weather.t); else drawPlaneChase(ctx, plane, weather.t);
  drawHud(ctx, plane, sortie, weather, cockpit);
  if (!started) drawTitle(ctx, sortie);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
