// Flight model: throttle, pitch, bank-to-turn, lift/stall, drag, wind.
import { clamp, wrapAngle } from "./rng.js";
import { groundHeight, RUNWAY } from "./world.js";

export function newPlane() {
  return {
    x: 0, y: 210, z: -1150,
    heading: 0, pitch: 0.02, roll: 0,
    speed: 62, vspeed: 0, throttle: 0.62,
    fuel: 100, hull: 100, onGround: false, crashed: false,
  };
}

export function stepPlane(p, input, wind, dt) {
  if (p.crashed) return;
  // Throttle and air brake.
  p.throttle = clamp(p.throttle + input.throttle * dt * 0.55, 0, 1);
  const brake = input.brake ? 26 : 0;
  // Pitch and roll ease toward commanded attitude.
  const pitchCmd = clamp(input.pitch, -1, 1) * 0.42;
  const rollCmd = clamp(input.roll, -1, 1) * 1.05;
  p.pitch += (pitchCmd - p.pitch) * Math.min(1, dt * 2.6);
  p.roll += (rollCmd - p.roll) * Math.min(1, dt * 3.4);
  // Banked turn plus rudder yaw.
  const turnRate = Math.tan(p.roll) * 9.81 / Math.max(28, p.speed);
  p.heading = wrapAngle(p.heading + (turnRate + input.yaw * 0.22) * dt);
  // Energy: thrust, gravity along flight path, quadratic drag.
  const thrust = p.throttle * (p.fuel > 0 ? 17.5 : 0);
  const gravityAlong = -Math.sin(p.pitch) * 9.81;
  const drag = 0.0038 * p.speed * p.speed + brake * 0.35;
  p.speed = clamp(p.speed + (thrust + gravityAlong - drag) * dt, 0, 118);
  // Lift: below stall speed the nose drops and sink builds quickly.
  const stallSpeed = 34;
  const liftFactor = clamp(p.speed / stallSpeed, 0, 1.25);
  p.stalled = p.speed < stallSpeed && !p.onGround;
  let climb = Math.sin(p.pitch) * p.speed * Math.min(1, liftFactor);
  // Ground effect: a cushion of extra lift in the last metres before
  // touchdown makes gentle landings feel floaty, not abrupt.
  const agl = p.y - groundHeight(p.x, p.z);
  if (agl < 26 && p.vspeed < 0) climb += (26 - agl) * 0.055;
  if (p.stalled) climb -= (stallSpeed - p.speed) * 0.55;
  p.vspeed += (climb - p.vspeed) * Math.min(1, dt * 2.2);
  // Integrate position with crosswind drift.
  const vx = Math.sin(p.heading) * p.speed + wind.x;
  const vz = Math.cos(p.heading) * p.speed + wind.z;
  p.x += vx * dt;
  p.z += vz * dt;
  p.y += p.vspeed * dt;
  p.fuel = Math.max(0, p.fuel - dt * (0.16 + p.throttle * 0.34));
  // Ground contact: runway landing, island scrape, or sea splash.
  const ground = groundHeight(p.x, p.z);
  const onRunway =
    Math.abs(p.x - RUNWAY.x) < RUNWAY.width / 2 &&
    Math.abs(p.z - RUNWAY.z) < RUNWAY.length / 2;
  const floor = onRunway ? RUNWAY.elev : ground;
  p.onGround = false;
  if (p.y <= floor + 3) {
    p.y = floor + 3;
    p.onGround = true;
    p.touchdown = { vspeed: p.vspeed, speed: p.speed, onRunway, at: performance.now() };
    if (onRunway) {
      p.speed = Math.max(0, p.speed - dt * 14);
      p.vspeed = 0;
      p.pitch *= 0.9; p.roll *= 0.85;
    } else if (p.speed > 46 || p.vspeed < -9) {
      p.crashed = true;
      p.hull = 0;
    } else {
      p.hull = Math.max(0, p.hull - dt * 22);
      p.speed = Math.max(0, p.speed - dt * 30);
      p.vspeed = 0;
      if (p.hull <= 0) p.crashed = true;
    }
  }
  p.altitudeAgl = Math.max(0, p.y - floor);
  return p;
}

export function landingGrade(touchdown) {
  if (!touchdown || !touchdown.onRunway) return null;
  const sink = Math.abs(touchdown.vspeed);
  if (sink < 2.2 && touchdown.speed < 58) return { label: "Pendaratan sutra", bonus: 600 };
  if (sink < 4.5 && touchdown.speed < 72) return { label: "Pendaratan mantap", bonus: 350 };
  if (sink < 7.5) return { label: "Pendaratan kasar", bonus: 120 };
  return { label: "Hantaman keras", bonus: 0 };
}
