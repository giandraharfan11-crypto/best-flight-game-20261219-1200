// HUD: glass panels, attitude indicator, compass strip, tapes, minimap,
// next-ring arrow, banners and the title / briefing / end screens.
import { clamp, headingDeg, TAU, wrapAngle } from "./rng.js";
import { ISLANDS, RUNWAY } from "./world.js";

const FONT = "Trebuchet MS, Segoe UI, sans-serif";

function panel(ctx, x, y, w, h, alpha = 0.52) {
  ctx.fillStyle = `rgba(13,17,40,${alpha})`;
  ctx.strokeStyle = "rgba(255,205,140,0.45)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill(); ctx.stroke();
}

function label(ctx, text, x, y, size, color, align = "left", weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawHud(ctx, w, h, state) {
  const p = state.plane;
  // Top-left: mission panel.
  panel(ctx, 18, 16, 340, 104);
  label(ctx, "LENTERA LANGIT", 34, 44, 21, "#ffd98a");
  label(ctx, `Level ${state.level + 1} · ${state.levelName}`, 34, 68, 15, "#cfe6ff", "left", 600);
  label(ctx, `Rings ${state.nextRing}/${state.rings.length}   Score ${state.score}`, 34, 94, 17, "#ffffff");
  if (state.combo > 1) label(ctx, `COMBO x${state.combo}`, 342, 68, 16, "#7df0ff", "right");
  // Top-right: flight data.
  panel(ctx, w - 318, 16, 300, 104);
  label(ctx, `ALT ${Math.max(0, Math.round(p.y * 3.281))} ft`, w - 34, 46, 21, "#ffffff", "right");
  label(ctx, `SPD ${Math.round(p.speed * 1.944)} kt   HDG ${String(headingDeg(p.heading)).padStart(3, "0")}°`, w - 34, 72, 16, "#cfe6ff", "right", 600);
  const vs = Math.round(p.vspeed * 196.85);
  label(ctx, `V/S ${vs >= 0 ? "+" : ""}${vs} fpm   WIND ${state.windLabel}`, w - 34, 96, 15, vs < -700 ? "#ff9d7a" : "#a9f0c2", "right", 600);
  drawCompass(ctx, w, p.heading);
  drawAttitude(ctx, 108, h - 118, 74, p);
  drawTapes(ctx, w, h, state);
  drawMinimap(ctx, w - 196, h - 212, 178, state);
  drawNextArrow(ctx, w, h, state);
  if (p.fuel < 20 && state.phase === "flying") {
    panel(ctx, w / 2 - 170, 168, 340, 42, 0.7);
    label(ctx, `LOW FUEL ${Math.round(p.fuel)}% — HEAD HOME`, w / 2, 196, 18, "#ffb45e", "center");
  }
  if (p.stalled) {
    const blink = Math.sin(performance.now() / 130) > 0;
    if (blink) {
      panel(ctx, w / 2 - 150, 118, 300, 46, 0.72);
      label(ctx, "STALL — NOSE DOWN + POWER", w / 2, 149, 19, "#ff6b5e", "center");
    }
  }
  if (state.message && performance.now() < state.messageUntil) {
    panel(ctx, w / 2 - 260, h - 92, 520, 48, 0.62);
    label(ctx, state.message, w / 2, h - 61, 20, "#ffe9b8", "center");
  }
}

function drawCompass(ctx, w, heading) {
  const cx = w / 2, y = 30, width = 360;
  panel(ctx, cx - width / 2, 14, width, 44, 0.45);
  ctx.save();
  ctx.beginPath(); ctx.rect(cx - width / 2 + 6, 16, width - 12, 40); ctx.clip();
  const deg = headingDeg(heading);
  const first = Math.floor((deg - 60) / 5) * 5;
  for (let raw = first; raw <= deg + 60; raw += 5) {
    const value = ((raw % 360) + 360) % 360;
    const x = cx + (raw - deg) * 3;
    const major = value % 30 === 0;
    ctx.fillStyle = major ? "#ffd98a" : "rgba(220,235,255,0.7)";
    ctx.fillRect(x - 1, major ? 24 : 30, 2, major ? 14 : 8);
    if (major) {
      const name = { 0: "N", 90: "E", 180: "S", 270: "W" }[value] || String(value / 10);
      label(ctx, name, x, 54, 14, "#ffffff", "center");
    }
  }
  ctx.restore();
  ctx.fillStyle = "#7df0ff";
  ctx.beginPath();
  ctx.moveTo(cx - 7, 14); ctx.lineTo(cx + 7, 14); ctx.lineTo(cx, 26);
  ctx.closePath(); ctx.fill();
  void y;
}

function drawAttitude(ctx, cx, cy, r, p) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-p.roll);
  const pitchPx = clamp(p.pitch, -0.6, 0.6) * r * 1.5;
  ctx.fillStyle = "#3d7ac2";
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = "#8a5a34";
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-r * 1.6, pitchPx - 1.5, r * 3.2, 3);
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  for (const off of [-30, -15, 15, 30]) {
    const len = Math.abs(off) === 30 ? 26 : 16;
    ctx.fillRect(-len / 2, pitchPx + off * 1.1, len, 2.4);
  }
  ctx.restore();
  // Fixed aircraft symbol + bezel.
  ctx.strokeStyle = "#ffd34d"; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 44, cy); ctx.lineTo(cx - 14, cy); ctx.lineTo(cx, cy + 9);
  ctx.lineTo(cx + 14, cy); ctx.lineTo(cx + 44, cy);
  ctx.stroke();
  ctx.fillStyle = "#ffd34d";
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, TAU); ctx.fill();
  ctx.strokeStyle = "rgba(255,205,140,0.8)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
  label(ctx, "ATTITUDE", cx, cy + r + 20, 12, "#cfe6ff", "center", 600);
}

function bar(ctx, x, y, w, frac, color, text) {
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(6, w * clamp(frac, 0, 1)), 13, 6); ctx.fill();
  label(ctx, text, x, y - 6, 13, "#eaf4ff", "left", 600);
}

function drawTapes(ctx, w, h, state) {
  const p = state.plane;
  panel(ctx, 214, h - 128, 252, 104, 0.46);
  bar(ctx, 232, h - 92, 216, p.throttle, "#ffb45e", `THROTTLE ${Math.round(p.throttle * 100)}%`);
  bar(ctx, 232, h - 58, 216, p.fuel / 100, p.fuel < 22 ? "#ff6b5e" : "#7df0ff", `FUEL ${Math.round(p.fuel)}%`);
  bar(ctx, 232, h - 24 - 0, 216, p.hull / 100, p.hull < 35 ? "#ff6b5e" : "#8dffb0", "");
  label(ctx, `HULL ${Math.round(p.hull)}%`, 232, h - 34, 13, "#eaf4ff", "left", 600);
  void w;
}

export function drawMinimap(ctx, x, y, size, state, big = false) {
  panel(ctx, x, y, size, size, big ? 0.78 : 0.58);
  const scale = size / 7600;
  const toMap = (wx, wz) => [x + size / 2 + wx * scale, y + size / 2 - (wz - 1500) * scale];
  // Sea tint + islands.
  ctx.fillStyle = "rgba(29,111,142,0.55)";
  ctx.beginPath(); ctx.roundRect(x + 5, y + 5, size - 10, size - 10, 9); ctx.fill();
  for (const isl of ISLANDS) {
    const [ix, iy] = toMap(isl.x, isl.z);
    ctx.fillStyle = isl.main ? "#57b06a" : "#3f9e5f";
    ctx.beginPath(); ctx.arc(ix, iy, Math.max(3, isl.r * scale), 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(242,207,154,0.9)"; ctx.lineWidth = 1.6; ctx.stroke();
    if (big) label(ctx, isl.name, ix, iy - isl.r * scale - 5, 13, "#ffe9b8", "center", 600);
  }
  // Runway.
  const [rx, ry] = toMap(RUNWAY.x, RUNWAY.z);
  ctx.fillStyle = "#ffd34d";
  ctx.fillRect(rx - 2.5, ry - RUNWAY.length * scale / 2, 5, RUNWAY.length * scale);
  // Route line + rings.
  ctx.strokeStyle = "rgba(125,240,255,0.65)"; ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  state.rings.forEach((ring, i) => {
    const [px, py] = toMap(ring.x, ring.z);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.stroke(); ctx.setLineDash([]);
  state.rings.forEach((ring) => {
    const [px, py] = toMap(ring.x, ring.z);
    ctx.fillStyle = ring.cleared ? "#8dffb0" : ring.index === state.nextRing ? "#7df0ff" : "#ffd34d";
    ctx.beginPath(); ctx.arc(px, py, big ? 9 : 5.5, 0, TAU); ctx.fill();
    ctx.fillStyle = "#12203a";
    label(ctx, String(ring.index + 1), px, py + (big ? 5 : 4), big ? 13 : 10, "#12203a", "center");
  });
  // Aircraft arrow.
  const [ax, ay] = toMap(state.plane.x, state.plane.z);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(state.plane.heading);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, big ? -15 : -10); ctx.lineTo(big ? 9 : 6, big ? 11 : 8); ctx.lineTo(0, big ? 5 : 3); ctx.lineTo(big ? -9 : -6, big ? 11 : 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, "N ↑", x + size - 14, y + 24, 14, "#ffe9b8", "right");
  if (!big) label(ctx, "MAP", x + 14, y + 24, 12, "#cfe6ff", "left", 600);
}

function drawNextArrow(ctx, w, h, state) {
  const target = state.rings[state.nextRing];
  const tx = target ? target.x : RUNWAY.x;
  const tz = target ? target.z : RUNWAY.z;
  const bearing = Math.atan2(tx - state.plane.x, tz - state.plane.z);
  const rel = wrapAngle(bearing - state.plane.heading);
  const dist = Math.round(Math.hypot(tx - state.plane.x, tz - state.plane.z));
  const cx = w / 2, cy = 104;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rel);
  ctx.fillStyle = target ? "#7df0ff" : "#ffd34d";
  ctx.beginPath();
  ctx.moveTo(0, -20); ctx.lineTo(11, 8); ctx.lineTo(0, 2); ctx.lineTo(-11, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, target ? `RING ${target.index + 1} · ${dist} m` : `RUNWAY · ${dist} m`, cx, cy + 38, 15, "#ffffff", "center");
  void h;
}

export function drawTitle(ctx, w, h, state, time) {
  ctx.fillStyle = "rgba(10,12,34,0.34)";
  ctx.fillRect(0, 0, w, h);
  const bob = Math.sin(time * 1.6) * 5;
  label(ctx, "LENTERA LANGIT", w / 2, 168 + bob, 76, "#ffe9b8", "center");
  label(ctx, "ARCHIPELAGO FLIGHT", w / 2, 214 + bob, 30, "#7df0ff", "center", 600);
  label(ctx, "Thread the lantern rings over a dusk archipelago, then land before the light is gone.", w / 2, 258, 20, "#ffffff", "center", 500);
  panel(ctx, w / 2 - 330, 300, 660, 196, 0.66);
  const lines = [
    `Mission: Level ${state.level + 1} — ${state.levelName}`,
    `Clear ${state.rings.length} rings in order, mind the crosswind, land on the lit runway.`,
    "W/S throttle · Arrows or mouse steer · Q/E rudder · Space brake",
    "C camera · P pause · R restart · M mute",
  ];
  lines.forEach((line, i) => label(ctx, line, w / 2, 344 + i * 38, 20, i === 0 ? "#ffd98a" : "#eaf4ff", "center", i === 0 ? 700 : 500));
  const pulse = 0.65 + 0.35 * Math.sin(time * 3.4);
  ctx.globalAlpha = pulse;
  label(ctx, "PRESS ENTER TO FLY", w / 2, 566, 30, "#ffd34d", "center");
  ctx.globalAlpha = 1;
  label(ctx, `Best score ${state.best}`, w / 2, 610, 17, "#cfe6ff", "center", 500);
}

export function drawEnd(ctx, w, h, state) {
  ctx.fillStyle = "rgba(8,10,30,0.55)";
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 360, 150, 720, 420, 0.82);
  const won = state.phase === "won";
  label(ctx, won ? "MISSION COMPLETE" : "MISSION OVER", w / 2, 224, 48, won ? "#8dffb0" : "#ff9d7a", "center");
  if (won) {
    const stars = state.stars || 1;
    for (let i = 0; i < 3; i++) {
      drawStar(ctx, w / 2 + (i - 1) * 92, 292, 34, i < stars ? "#ffd34d" : "rgba(255,255,255,0.22)");
    }
  }
  const lines = [
    state.endReason || "",
    `Score ${state.score}   ·   Rings ${state.nextRing}/${state.rings.length}`,
    `Fuel left ${Math.round(state.plane.fuel)}%   ·   Hull ${Math.round(state.plane.hull)}%`,
    `Time ${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, "0")}   ·   Best ${state.best}`,
  ];
  lines.forEach((line, i) => label(ctx, line, w / 2, 362 + i * 42, 22, i === 0 ? "#ffe9b8" : "#eaf4ff", "center", i === 0 ? 700 : 500));
  label(ctx, won ? "ENTER next level · R replay" : "ENTER / R try again", w / 2, 548, 20, "#7df0ff", "center", 600);
}

function drawStar(ctx, cx, cy, r, fill) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = -Math.PI / 2 + (i / 10) * TAU;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawMapScreen(ctx, w, h, state) {
  ctx.fillStyle = "rgba(8,12,34,0.62)";
  ctx.fillRect(0, 0, w, h);
  label(ctx, "MISSION MAP — LENTERA LANGIT", w / 2, 64, 34, "#ffe9b8", "center");
  drawMinimap(ctx, w / 2 - 470, 92, 560, state, true);
  panel(ctx, w / 2 + 130, 92, 430, 560, 0.8);
  const lines = [
    [`Level ${state.level + 1}`, state.levelName],
    ["Rings", `${state.nextRing} / ${state.rings.length} cleared`],
    ["Score", String(state.score)],
    ["Wind", state.windLabel],
    ["Fuel", `${Math.round(state.plane.fuel)}%`],
    ["Objective", "Clear every ring, then"],
    ["", "land on the lit runway."],
    ["Tip", "Chain rings quickly to"],
    ["", "grow the combo bonus."],
  ];
  lines.forEach(([k, v], i) => {
    label(ctx, k, w / 2 + 162, 152 + i * 52, 19, "#7df0ff", "left", 600);
    label(ctx, v, w / 2 + 528, 152 + i * 52, 20, "#ffffff", "right");
  });
}
