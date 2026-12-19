// flight.js — the Emberwind mail plane: throttle/turn discipline, stall, fuel, damage, landings.
import { terrainHeight, RUNWAY } from './world.js';
export function newPlane() {
  return { x: 0, y: 300, z: -2600, heading: 0, pitch: 0.02, roll: 0, speed: 62, throttle: 0.72,
    fuel: 100, hull: 100, flaps: false, gear: true, vy: 0, stall: false, landed: false, crashed: false,
    airTime: 0, distance: 0, landings: 0, lastLanding: null, wind: 0 };
}
export const STALL_SPEED = 34, MAX_SPEED = 118;
export function stepFlight(p, input, dt, weather) {
  if (p.crashed) return [];
  const events = [];
  p.throttle = clamp(p.throttle + input.throttle * dt * 0.55, 0, 1);
  const authority = clamp(p.speed / 70, 0.25, 1.15);            // controls answer at every speed, weakly when slow
  p.roll += ((input.roll * 0.95) - p.roll) * Math.min(1, dt * 3.2);
  p.pitch = clamp(p.pitch + input.pitch * dt * 0.55 * authority - p.pitch * dt * 0.35, -0.62, 0.55);
  p.stall = p.speed < STALL_SPEED && !p.landed;
  if (p.stall) p.pitch = clamp(p.pitch - dt * 0.8, -0.62, 0.55); // nose drops: recover with throttle + dive
  const turnRate = Math.sin(p.roll) * 0.62 * authority;
  p.heading = wrapAngle(p.heading + turnRate * dt);
  const drag = 0.0016 * p.speed * p.speed + (p.flaps ? 9 : 0) + (p.gear ? 3.5 : 0) + Math.abs(p.roll) * 7;
  const thrust = p.throttle * 46 * (p.fuel > 0 ? 1 : 0);
  p.speed = clamp(p.speed + (thrust - drag - Math.sin(p.pitch) * 30) * dt, 0, MAX_SPEED);
  p.fuel = Math.max(0, p.fuel - dt * (0.22 + p.throttle * 0.85));
  p.wind = weather.gust * Math.sin(weather.t * 0.7 + p.z * 0.001);
  const vx = Math.sin(p.heading) * p.speed + p.wind, vz = Math.cos(p.heading) * p.speed;
  p.vy = Math.sin(p.pitch) * p.speed - (p.stall ? 13 : 0) + weather.lift;
  p.x += vx * dt; p.z += vz * dt; p.y += p.vy * dt;
  p.airTime += dt; p.distance += p.speed * dt;
  const ground = terrainHeight(p.x, p.z);
  const onRunway = Math.abs(p.x - RUNWAY.x) < RUNWAY.width && Math.abs(p.z - RUNWAY.z) < RUNWAY.length / 2;
  const floor = onRunway ? RUNWAY.elev + 3 : ground + 3;
  if (p.y <= floor) {
    p.y = floor;
    const sink = -p.vy, bank = Math.abs(p.roll);
    if (onRunway && p.gear && sink < 9 && bank < 0.35 && p.speed < 78) {
      if (!p.landed) {
        p.landings++;
        const grade = sink < 2.5 && bank < 0.12 ? 'SILK' : sink < 5 ? 'SMOOTH' : 'FIRM';
        p.lastLanding = { grade, sink: +sink.toFixed(1), speed: Math.round(p.speed * 1.94) };
        events.push({ type: 'landing', grade, sink });
        if (grade === 'FIRM') p.hull = Math.max(0, p.hull - 6);
      }
      p.landed = true; p.vy = 0; p.pitch *= 0.8; p.roll *= 0.7;
      p.speed = Math.max(0, p.speed - dt * (input.brake ? 26 : 7));
      if (p.speed > 46 && p.throttle > 0.75) { p.landed = false; p.y += 2; events.push({ type: 'takeoff' }); }
    } else if (sink > 16 || bank > 0.7 || (!onRunway && p.speed > 40)) {
      p.crashed = true; p.hull = Math.max(0, p.hull - 55);
      events.push({ type: 'crash', sink, onRunway });
    } else {
      p.landed = true; p.vy = 0; p.speed = Math.max(0, p.speed - dt * 18);
      if (p.speed > 30) { p.hull = Math.max(0, p.hull - dt * 9); events.push({ type: 'rough-ground' }); }
    }
  } else if (p.y > floor + 6) p.landed = false;
  if (p.hull <= 0 && !p.crashed) { p.crashed = true; events.push({ type: 'hull-lost' }); }
  return events;
}
export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
export function wrapAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
export function headingDeg(p) { return ((Math.round(p.heading * 180 / Math.PI) % 360) + 360) % 360; }
export function knots(p) { return Math.round(p.speed * 1.94); }
export function feet(p) { return Math.round(p.y * 3.28); }
