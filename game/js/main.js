// Lentera Langit — game state, input, mission logic and the frame loop.
import { clamp, wrapAngle } from "./rng.js";
import { LEVELS, RUNWAY, buildScatter, ringsForLevel } from "./world.js";
import { landingGrade, newPlane, stepPlane } from "./physics.js";
import {
  Projector, drawCockpit, drawParticles, drawPlaneChase, drawSea,
  drawSky, drawVignette, drawWorld, makeCamera,
} from "./render.js";
import { drawEnd, drawHud, drawMapScreen, drawTitle } from "./hud.js";
import { SoundBank } from "./audio.js";

const canvas = document.getElementById("view");
const ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height;
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7) || 7;
const shot = params.get("shot") || "";
const sound = new SoundBank();

const state = {
  phase: "title", // title | flying | paused | won | lost | map
  level: 0, levelName: LEVELS[0].name,
  plane: newPlane(), rings: [], nextRing: 0,
  score: 0, combo: 0, comboTimer: 0, elapsed: 0,
  scatter: buildScatter(seed), particles: [],
  camera: "chase", message: "", messageUntil: 0,
  wind: { x: 0, z: 0 }, windLabel: "CALM",
  best: Number(localStorage.getItem("lentera-best") || 0),
  endReason: "", stars: 0, darkness: 0.25, landedAt: 0,
};

function say(text, ms = 2600) {
  state.message = text;
  state.messageUntil = performance.now() + ms;
}

function setupLevel(level) {
  const cfg = LEVELS[Math.min(level, LEVELS.length - 1)];
  state.level = level;
  state.levelName = cfg.name;
  state.plane = newPlane();
  state.plane.fuel = cfg.fuel;
  state.rings = ringsForLevel(level);
  state.nextRing = 0;
  state.score = 0; state.combo = 0; state.comboTimer = 0;
  state.elapsed = 0; state.particles = [];
  state.endReason = ""; state.stars = 0; state.landedAt = 0;
  const windDir = 0.7 + level * 0.9;
  state.wind = { x: Math.sin(windDir) * cfg.wind, z: Math.cos(windDir) * cfg.wind * 0.35 };
  state.windLabel = `${Math.round(cfg.wind * 1.944)} kt ${state.wind.x >= 0 ? "→" : "←"}`;
  state.darkness = 0.18 + level * 0.16;
}

function startMission() {
  sound.ensure();
  setupLevel(state.level);
  state.phase = "flying";
  say(`Level ${state.level + 1}: ${state.levelName} — clear ${state.rings.length} rings!`, 3400);
}

function finish(won, reason) {
  state.phase = won ? "won" : "lost";
  state.endReason = reason;
  if (state.score > state.best) {
    state.best = state.score;
    localStorage.setItem("lentera-best", String(state.best));
  }
  if (won) {
    const fuelBonus = Math.round(state.plane.fuel * 4);
    state.score += fuelBonus;
    const par = LEVELS[Math.min(state.level, LEVELS.length - 1)].par;
    state.stars = state.score > par * 9 ? 3 : state.score > par * 6 ? 2 : 1;
    sound.fanfare();
  }
}

// Deterministic scenes for ?shot=cover|cockpit|landing|map&seed=N,
// matching the packaged screenshots.
function applyShot() {
  if (!shot) return;
  setupLevel(shot === "landing" ? 2 : 0);
  const p = state.plane;
  if (shot === "cover") {
    Object.assign(p, { x: -140, y: 235, z: -620, heading: 0.10, pitch: 0.03, roll: -0.14, speed: 74, throttle: 0.72, fuel: 86 });
    state.nextRing = 0; state.score = 1250; state.combo = 2;
  } else if (shot === "cockpit") {
    Object.assign(p, { x: -420, y: 255, z: 1120, heading: -0.32, pitch: 0.05, roll: 0.18, speed: 81, throttle: 0.78, fuel: 74 });
    state.camera = "cockpit";
    state.rings[0].cleared = true; state.nextRing = 1; state.score = 2400; state.combo = 3;
  } else if (shot === "landing") {
    Object.assign(p, { x: 26, y: 92, z: -880, heading: -0.03, pitch: -0.06, roll: 0.05, speed: 52, throttle: 0.34, fuel: 41, vspeed: -2.6 });
    state.rings.forEach((r) => { r.cleared = true; });
    state.nextRing = state.rings.length; state.score = 5600;
    state.darkness = 0.62;
  } else if (shot === "map") {
    Object.assign(p, { x: -300, y: 260, z: 900, heading: -0.2, speed: 70, fuel: 68 });
    state.rings[0].cleared = true; state.rings[1].cleared = true;
    state.nextRing = 2; state.score = 3100; state.combo = 2;
    state.phase = "map";
    return;
  } else {
    return;
  }
  state.phase = "flying";
  state.frozenShot = true;
}

// ---- Input -------------------------------------------------------------
const keys = new Set();
const mouse = { x: 0, y: 0, active: false };
addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === "enter") {
    if (state.phase === "title") startMission();
    else if (state.phase === "won") { state.level = Math.min(state.level + 1, LEVELS.length - 1); startMission(); }
    else if (state.phase === "lost") startMission();
  }
  if (k === "r" && state.phase !== "title") startMission();
  if (k === "c") state.camera = state.camera === "chase" ? "cockpit" : "chase";
  if (k === "p") {
    if (state.phase === "flying") state.phase = "paused";
    else if (state.phase === "paused") state.phase = "flying";
  }
  if (k === "m") say(sound.toggleMute() ? "Sound muted" : "Sound on", 1400);
  if (k === "f") {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.getElementById("stage").requestFullscreen?.();
  }
  if (k === "tab") {
    e.preventDefault();
    state.phase = state.phase === "map" ? "flying" : "map";
  }
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener("pointermove", (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
  mouse.active = true;
});
canvas.addEventListener("pointerdown", () => {
  sound.ensure();
  if (state.phase === "title") startMission();
});

function readInput() {
  const input = { throttle: 0, pitch: 0, roll: 0, yaw: 0, brake: false };
  if (keys.has("w") || keys.has("shift")) input.throttle += 1;
  if (keys.has("s") || keys.has("control")) input.throttle -= 1;
  if (keys.has("arrowup")) input.pitch -= 1;
  if (keys.has("arrowdown")) input.pitch += 1;
  if (keys.has("arrowleft") || keys.has("a")) input.roll -= 1;
  if (keys.has("arrowright") || keys.has("d")) input.roll += 1;
  if (keys.has("q")) input.yaw -= 1;
  if (keys.has("e")) input.yaw += 1;
  input.brake = keys.has(" ");
  if (mouse.active && input.pitch === 0 && input.roll === 0) {
    input.roll = clamp(mouse.x * 1.15, -1, 1);
    input.pitch = clamp(-mouse.y * 0.95, -1, 1);
  }
  return input;
}

// ---- Mission logic -------------------------------------------------------
function burst(x, y, color, n = 26) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 190;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
      r: 2 + Math.random() * 4, life: 1, color,
    });
  }
}

function checkRing(prev) {
  const ring = state.rings[state.nextRing];
  if (!ring) return;
  const p = state.plane;
  const crossed = (prev.z - ring.z) * (p.z - ring.z) <= 0 || Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z) < ring.r * 0.8;
  if (!crossed) return;
  const lateral = Math.hypot(p.x - ring.x, p.y - ring.y);
  if (lateral <= ring.r) {
    ring.cleared = true;
    state.nextRing += 1;
    state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
    state.comboTimer = 16;
    const gained = 400 + state.combo * 120 + Math.round(clamp(1 - lateral / ring.r, 0, 1) * 250);
    state.score += gained;
    burst(W / 2, H * 0.44, "#7df0ff", 34);
    sound.ring(state.combo);
    say(state.nextRing >= state.rings.length
      ? "All rings clear — land on the lit runway!"
      : `Ring ${ring.index + 1} clear! +${gained}${state.combo > 1 ? ` · combo x${state.combo}` : ""}`);
  } else if (Math.abs(p.z - ring.z) < 30 && lateral < ring.r * 2.4) {
    say("Missed the ring — circle back through the cyan hoop.", 2200);
    state.combo = 0; state.comboTimer = 0;
  }
}

function update(dt) {
  const p = state.plane;
  if (state.phase !== "flying") return;
  state.elapsed += dt;
  state.comboTimer = Math.max(0, state.comboTimer - dt);
  if (state.comboTimer === 0) state.combo = 0;
  const prev = { x: p.x, y: p.y, z: p.z };
  const wasAirborne = !p.onGround;
  stepPlane(p, readInput(), state.wind, dt);
  checkRing(prev);
  sound.update(p.throttle, p.speed, p.stalled);
  // Slipstream sparkle behind the aircraft in chase view.
  if (state.camera === "chase" && Math.random() < 0.65) {
    state.particles.push({
      x: W / 2 + (Math.random() - 0.5) * 130, y: H * 0.68 + Math.random() * 26,
      vx: (Math.random() - 0.5) * 26, vy: 66 + Math.random() * 60,
      r: 1.6 + Math.random() * 2.6, life: 0.75, color: "rgba(255,226,190,0.9)",
    });
  }
  if (p.crashed) {
    burst(W / 2, H * 0.62, "#ff9d7a", 60);
    sound.thud(true);
    finish(false, p.y <= 4 ? "You ditched in the sea." : "The airframe gave up on the hillside.");
    return;
  }
  if (wasAirborne && p.onGround && p.touchdown && p.touchdown.onRunway) {
    const grade = landingGrade(p.touchdown);
    if (grade) {
      sound.thud(grade.bonus === 0);
      if (state.nextRing >= state.rings.length) {
        state.score += grade.bonus;
        state.landedAt = state.elapsed;
        finish(true, `${grade.label}! Landing bonus +${grade.bonus}.`);
        return;
      }
      say("Touchdown — but rings remain. Take off again!", 3000);
    }
  }
  if (p.fuel <= 0 && p.onGround && p.speed < 4) {
    finish(false, "Out of fuel on the ground, short of home.");
  }
  // Keep the play area forgiving: soft turn-back hint at the edge.
  if (Math.hypot(p.x, p.z - 1500) > 5200) {
    say("The lanterns fade out here — turn back toward the islands.", 1800);
    p.heading = wrapAngle(p.heading + dt * 0.25);
  }
  void RUNWAY;
}

// ---- Frame ---------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  const time = now / 1000;
  if (!state.frozenShot) update(dt);
  else if (state.phase === "flying") {
    // Shot scenes drift gently so the page still feels alive.
    state.plane.roll += Math.sin(time * 0.8) * 0.0004;
  }
  for (const pt of state.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 130 * dt; pt.life -= dt * 0.85;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);

  const cam = makeCamera(state.plane, state.camera);
  const proj = new Projector(cam, W, H);
  const horizonY = drawSky(ctx, W, H, cam, time, state.darkness);
  drawSea(ctx, W, H, horizonY, cam, time);
  drawWorld(ctx, W, H, proj, state, time);
  if (state.camera === "chase") drawPlaneChase(ctx, W, H, state.plane, time);
  else drawCockpit(ctx, W, H, state.plane, time);
  drawParticles(ctx, state.particles);
  drawVignette(ctx, W, H, state.camera === "cockpit" ? 0.42 : 0.32);
  if (state.phase === "title") {
    drawTitle(ctx, W, H, state, time);
  } else if (state.phase === "map") {
    drawHud(ctx, W, H, state);
    drawMapScreen(ctx, W, H, state);
  } else {
    drawHud(ctx, W, H, state);
    if (state.phase === "paused") {
      ctx.fillStyle = "rgba(8,10,30,0.45)";
      ctx.fillRect(0, 0, W, H);
      ctx.font = "700 52px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffe9b8";
      ctx.fillText("PAUSED", W / 2, H / 2);
      ctx.font = "500 20px Trebuchet MS, sans-serif";
      ctx.fillStyle = "#eaf4ff";
      ctx.fillText("P to resume · Tab for the mission map", W / 2, H / 2 + 42);
    }
    if (state.phase === "won" || state.phase === "lost") drawEnd(ctx, W, H, state);
  }
  requestAnimationFrame(frame);
}

setupLevel(0);
applyShot();
requestAnimationFrame(frame);
