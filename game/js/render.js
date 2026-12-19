// Canvas pseudo-3D renderer: dusk sky, sea, projected islands, runway,
// glowing rings, lighthouse, clouds, boats, particles and the aircraft.
import { clamp, lerp, TAU, wrapAngle } from "./rng.js";
import { ISLANDS, LIGHTHOUSE, RUNWAY, VILLAGE, groundHeight } from "./world.js";

export const PALETTE = {
  skyTop: "#232a63", skyMid: "#7a4a8f", skyLow: "#e8703f", horizon: "#ffb45e",
  seaDeep: "#123a5e", seaNear: "#1d6f8e", sun: "#ffd98a",
  sand: "#f2cf9a", grass: "#3f9e5f", forest: "#1f6b43", rock: "#6b5a72",
  ring: "#ffd34d", ringNext: "#7df0ff", planeBody: "#f4f1e8", planeAccent: "#e8452c",
};

export function makeCamera(plane, mode) {
  if (mode === "cockpit") {
    return { x: plane.x, y: plane.y + 2, z: plane.z, heading: plane.heading, pitch: plane.pitch, roll: plane.roll };
  }
  const back = 46, up = 13;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    y: plane.y + up,
    z: plane.z - Math.cos(plane.heading) * back,
    heading: plane.heading, pitch: plane.pitch * 0.72 - 0.03, roll: plane.roll * 0.55,
  };
}

export class Projector {
  constructor(cam, w, h) {
    this.cam = cam; this.w = w; this.h = h;
    this.focal = h * 1.15;
    this.cx = w / 2; this.cy = h * 0.52;
    this.cosH = Math.cos(-cam.heading); this.sinH = Math.sin(-cam.heading);
  }
  // Returns {x, y, depth, scale} or null when behind the camera.
  project(x, y, z) {
    const dx = x - this.cam.x, dy = y - this.cam.y, dz = z - this.cam.z;
    const rx = dx * this.cosH - dz * this.sinH;
    const rz = dx * this.sinH + dz * this.cosH;
    if (rz < 4) return null;
    const pitchShift = Math.tan(this.cam.pitch) * this.focal;
    let sx = this.cx + (rx / rz) * this.focal;
    let sy = this.cy - (dy / rz) * this.focal + pitchShift;
    // Roll rotates the whole image around screen centre.
    const cosR = Math.cos(this.cam.roll), sinR = Math.sin(this.cam.roll);
    const ox = sx - this.cx, oy = sy - this.cy;
    sx = this.cx + ox * cosR - oy * sinR;
    sy = this.cy + ox * sinR + oy * cosR;
    return { x: sx, y: sy, depth: rz, scale: this.focal / rz };
  }
}

function poly(ctx, pts, fill) {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawSky(ctx, w, h, cam, time, darkness) {
  const horizonY = h * 0.52 + Math.tan(cam.pitch) * h * 1.15;
  const grad = ctx.createLinearGradient(0, 0, 0, horizonY + 40);
  grad.addColorStop(0, darkness > 0.5 ? "#141a45" : PALETTE.skyTop);
  grad.addColorStop(0.45, PALETTE.skyMid);
  grad.addColorStop(0.78, PALETTE.skyLow);
  grad.addColorStop(1, PALETTE.horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Stars fade in as darkness grows.
  if (darkness > 0.15) {
    ctx.fillStyle = `rgba(255,244,214,${0.75 * darkness})`;
    for (let i = 0; i < 110; i++) {
      const sx = ((i * 379) % w) + Math.sin(i * 7.3) * 20;
      const sy = ((i * 173) % Math.max(60, horizonY * 0.75));
      const tw = 0.6 + 0.4 * Math.sin(time * 2 + i);
      ctx.globalAlpha = tw * darkness;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // Sun low over the sea, offset by heading so it tracks the world.
  const sunAngle = wrapAngle(2.75 - cam.heading);
  const sunX = w / 2 + Math.tan(clamp(sunAngle, -1.1, 1.1)) * w * 0.55;
  const sunY = horizonY - h * 0.10;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 260);
  glow.addColorStop(0, "rgba(255,217,138,0.95)");
  glow.addColorStop(0.25, "rgba(255,160,80,0.55)");
  glow.addColorStop(1, "rgba(255,140,70,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, TAU);
  ctx.fillStyle = PALETTE.sun; ctx.fill();
  return horizonY;
}

export function drawSea(ctx, w, h, horizonY, cam, time) {
  const grad = ctx.createLinearGradient(0, horizonY, 0, h);
  grad.addColorStop(0, "#2b7ea6");
  grad.addColorStop(0.35, PALETTE.seaNear);
  grad.addColorStop(1, PALETTE.seaDeep);
  ctx.save();
  ctx.translate(w / 2, h / 2); ctx.rotate(cam.roll * 0.9); ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = grad;
  ctx.fillRect(-w * 0.3, horizonY, w * 1.6, h);
  // Sun glitter path.
  const sunAngle = wrapAngle(2.75 - cam.heading);
  const gx = w / 2 + Math.tan(clamp(sunAngle, -1.1, 1.1)) * w * 0.55;
  for (let i = 0; i < 90; i++) {
    const t = i / 90;
    const y = horizonY + 6 + t * t * (h - horizonY);
    const spread = 26 + t * 230;
    const x = gx + Math.sin(i * 12.9898 + time * 1.7) * spread * 0.5;
    ctx.fillStyle = `rgba(255,${180 + Math.floor(t * 50)},110,${0.5 - t * 0.3})`;
    ctx.fillRect(x, y, 14 + t * 66, 2.4);
  }
  // Gentle wave sparkle.
  ctx.fillStyle = "rgba(190,235,255,0.28)";
  for (let i = 0; i < 130; i++) {
    const y = horizonY + ((i * 97 + Math.floor(time * 14)) % Math.max(40, h - horizonY));
    const x = (i * 613) % w;
    ctx.fillRect(x, y, 10 + (i % 5) * 7, 1.8);
  }
  ctx.restore();
}

function islandPolys(proj, isl) {
  const rings = [];
  const steps = 26;
  for (const frac of [1, 0.8, 0.58, 0.36, 0.16]) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * TAU;
      const wobble = 1 + 0.10 * Math.sin(a * 3 + isl.x * 0.01) + 0.06 * Math.sin(a * 5 + isl.z * 0.01);
      const x = isl.x + Math.cos(a) * isl.r * frac * wobble;
      const z = isl.z + Math.sin(a) * isl.r * frac * wobble;
      const y = isl.main ? isl.h * Math.min(1, (1 - frac) * 3.2) : isl.h * Math.pow(1 - frac, 1.35);
      const p = proj.project(x, Math.max(1.5, y), z);
      if (!p) { pts.length = 0; break; }
      pts.push(p);
    }
    if (pts.length) rings.push({ frac, pts });
  }
  return rings;
}

export function drawWorld(ctx, w, h, proj, state, time) {
  const cam = proj.cam;
  // Distant islands first (painter's order by centre depth).
  const sorted = [...ISLANDS].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const isl of sorted) {
    const dist = Math.hypot(isl.x - cam.x, isl.z - cam.z);
    if (dist > 7500) continue;
    const layers = islandPolys(proj, isl);
    const fills = [PALETTE.sand, "#8fce6e", PALETTE.grass, PALETTE.forest, isl.h > 130 ? PALETTE.rock : "#2c7a4b"];
    layers.forEach((layer, i) => poly(ctx, layer.pts, fills[Math.min(i, fills.length - 1)]));
    // Snowy / lit peak cap for the tall volcanoes.
    if (isl.h > 150) {
      const peak = proj.project(isl.x, isl.h + 4, isl.z);
      if (peak) {
        const s = Math.max(4, peak.scale * 60);
        poly(ctx, [
          { x: peak.x - s, y: peak.y + s * 0.8 },
          { x: peak.x, y: peak.y - s * 0.4 },
          { x: peak.x + s, y: peak.y + s * 0.8 },
        ], "#ffe3c2");
      }
    }
  }
  drawTrees(ctx, proj, state.scatter.trees, cam);
  drawBoats(ctx, proj, state.scatter.boats, time);
  drawVillage(ctx, proj, time);
  drawRunway(ctx, proj, time);
  drawLighthouse(ctx, proj, time);
  drawRings(ctx, proj, state, time);
  drawClouds(ctx, proj, state.scatter.clouds, cam, time);
}

function drawTrees(ctx, proj, trees, cam) {
  for (const t of trees) {
    const d = Math.hypot(t.x - cam.x, t.z - cam.z);
    if (d > 2600) continue;
    const base = proj.project(t.x, t.y, t.z);
    const top = proj.project(t.x, t.y + t.s, t.z);
    if (!base || !top) continue;
    const r = Math.max(1.6, base.scale * t.s * 0.55);
    ctx.fillStyle = t.tone > 0.5 ? "#1d6b41" : "#2e8b57";
    ctx.beginPath(); ctx.arc(top.x, top.y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(255,190,120,0.35)";
    ctx.beginPath(); ctx.arc(top.x - r * 0.35, top.y - r * 0.35, r * 0.45, 0, TAU); ctx.fill();
  }
}

function drawBoats(ctx, proj, boats, time) {
  for (const b of boats) {
    const p = proj.project(b.x, 2, b.z);
    if (!p || p.depth > 3800) continue;
    const s = Math.max(2, p.scale * b.s);
    const bob = Math.sin(time * 1.4 + b.x) * s * 0.06;
    poly(ctx, [
      { x: p.x - s, y: p.y + bob }, { x: p.x + s, y: p.y + bob },
      { x: p.x + s * 0.55, y: p.y + s * 0.4 + bob }, { x: p.x - s * 0.55, y: p.y + s * 0.4 + bob },
    ], "#5a3b2e");
    poly(ctx, [
      { x: p.x, y: p.y - s * 1.5 + bob }, { x: p.x, y: p.y + bob },
      { x: p.x + s * 0.8, y: p.y + bob },
    ], "#fff3da");
  }
}

function drawVillage(ctx, proj, time) {
  for (let i = 0; i < VILLAGE.length; i++) {
    const house = VILLAGE[i];
    const gy = groundHeight(house.x, house.z);
    const base = proj.project(house.x, gy, house.z);
    const top = proj.project(house.x, gy + house.s, house.z);
    if (!base || !top || base.depth > 4200) continue;
    const hw = clamp(base.scale * house.s * 0.9, 1.5, 22);
    poly(ctx, [
      { x: base.x - hw, y: base.y }, { x: base.x + hw, y: base.y },
      { x: top.x + hw * 0.8, y: top.y }, { x: top.x - hw * 0.8, y: top.y },
    ], "#e8dcc4");
    poly(ctx, [
      { x: top.x - hw, y: top.y }, { x: top.x, y: top.y - hw * 0.75 }, { x: top.x + hw, y: top.y },
    ], "#a04a34");
    // Window lanterns flicker gently.
    const flicker = 0.75 + 0.25 * Math.sin(time * 3 + i * 1.7);
    ctx.fillStyle = `rgba(255,205,120,${flicker})`;
    const wr = clamp(hw * 0.22, 1, 4);
    ctx.fillRect(base.x - wr, (base.y + top.y) / 2 - wr, wr * 2, wr * 2);
  }
}

function drawRunway(ctx, proj, time) {
  const hw = RUNWAY.width / 2, hl = RUNWAY.length / 2, y = RUNWAY.elev + 1;
  const corners = [
    proj.project(RUNWAY.x - hw, y, RUNWAY.z - hl),
    proj.project(RUNWAY.x + hw, y, RUNWAY.z - hl),
    proj.project(RUNWAY.x + hw, y, RUNWAY.z + hl),
    proj.project(RUNWAY.x - hw, y, RUNWAY.z + hl),
  ];
  if (corners.some((c) => !c)) return;
  poly(ctx, corners, "#333a4a");
  // Centreline dashes.
  ctx.fillStyle = "#ffe9b8";
  for (let i = 0; i < 11; i++) {
    const z = RUNWAY.z - hl + 30 + i * 56;
    const a = proj.project(RUNWAY.x - 1.6, y + 0.4, z);
    const b = proj.project(RUNWAY.x + 1.6, y + 0.4, z + 26);
    if (a && b) ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(2, Math.abs(b.x - a.x)), Math.max(2, Math.abs(b.y - a.y)));
  }
  // Edge lights, brighter as dusk deepens, with a chase pulse.
  for (let i = 0; i <= 12; i++) {
    const z = RUNWAY.z - hl + (i / 12) * RUNWAY.length;
    for (const side of [-1, 1]) {
      const p = proj.project(RUNWAY.x + side * (hw + 3), y + 2, z);
      if (!p) continue;
      const pulse = 0.65 + 0.35 * Math.sin(time * 4 - i * 0.7);
      const r = clamp(p.scale * 3.2, 1.6, 7) * pulse;
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.4);
      glow.addColorStop(0, "rgba(255,220,150,0.95)");
      glow.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.4, 0, TAU); ctx.fill();
      ctx.fillStyle = "#fff2cf";
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, TAU); ctx.fill();
    }
  }
  // Threshold chevrons.
  ctx.fillStyle = "#ffd34d";
  for (let i = -2; i <= 2; i++) {
    const p = proj.project(RUNWAY.x + i * 8, y + 0.5, RUNWAY.z - hl + 14);
    if (p) ctx.fillRect(p.x - 3, p.y - 2, 6, 4);
  }
}

function drawLighthouse(ctx, proj, time) {
  const baseY = groundHeight(LIGHTHOUSE.x, LIGHTHOUSE.z);
  const base = proj.project(LIGHTHOUSE.x, baseY, LIGHTHOUSE.z);
  const top = proj.project(LIGHTHOUSE.x, baseY + LIGHTHOUSE.h, LIGHTHOUSE.z);
  if (!base || !top) return;
  const wHalf = clamp(base.scale * 9, 2, 26);
  poly(ctx, [
    { x: base.x - wHalf, y: base.y }, { x: base.x + wHalf, y: base.y },
    { x: top.x + wHalf * 0.55, y: top.y }, { x: top.x - wHalf * 0.55, y: top.y },
  ], "#f6efe2");
  ctx.fillStyle = PALETTE.planeAccent;
  for (let i = 0; i < 3; i++) {
    const t = 0.18 + i * 0.3;
    const y = lerp(base.y, top.y, t);
    const ww = lerp(wHalf, wHalf * 0.55, t);
    ctx.fillRect(top.x - ww, y, ww * 2, Math.max(2, (base.y - top.y) * 0.13));
  }
  // Rotating beam.
  const ang = time * 0.7;
  const beamLen = clamp(top.scale * 700, 60, 520);
  const grad = ctx.createLinearGradient(top.x, top.y, top.x + Math.cos(ang) * beamLen, top.y + Math.sin(ang) * beamLen * 0.22);
  grad.addColorStop(0, "rgba(255,240,190,0.75)");
  grad.addColorStop(1, "rgba(255,240,190,0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(top.x + Math.cos(ang) * beamLen, top.y + Math.sin(ang) * beamLen * 0.22 - 16);
  ctx.lineTo(top.x + Math.cos(ang) * beamLen, top.y + Math.sin(ang) * beamLen * 0.22 + 16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff6d8";
  ctx.beginPath(); ctx.arc(top.x, top.y, clamp(top.scale * 6, 2, 9), 0, TAU); ctx.fill();
}

function drawRings(ctx, proj, state, time) {
  const rings = [...state.rings].sort((a, b) => {
    const da = Math.hypot(a.x - proj.cam.x, a.z - proj.cam.z);
    const db = Math.hypot(b.x - proj.cam.x, b.z - proj.cam.z);
    return db - da;
  });
  for (const ring of rings) {
    const p = proj.project(ring.x, ring.y, ring.z);
    if (!p || p.depth > 6500) continue;
    const isNext = ring.index === state.nextRing;
    const r = clamp(p.scale * ring.r, 3, 420);
    const squash = 0.92;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, squash);
    const pulse = isNext ? 1 + 0.045 * Math.sin(time * 4.2) : 1;
    ctx.beginPath(); ctx.arc(0, 0, r * pulse, 0, TAU);
    ctx.strokeStyle = ring.cleared ? "rgba(140,255,190,0.5)" : isNext ? PALETTE.ringNext : "rgba(255,211,77,0.85)";
    ctx.lineWidth = clamp(r * 0.10, 2, 18);
    ctx.shadowColor = isNext ? PALETTE.ringNext : PALETTE.ring;
    ctx.shadowBlur = isNext ? 26 : 12;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Lantern beads around the hoop.
    const beads = 12;
    for (let i = 0; i < beads; i++) {
      const a = (i / beads) * TAU + time * (isNext ? 0.9 : 0.25);
      ctx.fillStyle = i % 2 ? "#fff3cf" : (isNext ? "#aef4ff" : "#ffd98a");
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * pulse, Math.sin(a) * r * pulse, clamp(r * 0.045, 1.4, 7), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    if (isNext && p.depth > 120) {
      ctx.fillStyle = "rgba(220,250,255,0.95)";
      ctx.font = `700 ${clamp(r * 0.34, 13, 30)}px Trebuchet MS, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(String(ring.index + 1), p.x, p.y - r - 12);
    }
  }
}

function drawClouds(ctx, proj, clouds, cam, time) {
  const sorted = [...clouds].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const c of sorted) {
    const driftX = c.x + Math.sin(time * 0.02 + c.z * 0.001) * 40;
    const p = proj.project(driftX, c.y, c.z);
    if (!p || p.depth > 7000) continue;
    const s = clamp(p.scale * c.s, 4, 340);
    const warm = c.tone > 0.45;
    ctx.fillStyle = warm ? "rgba(255,183,150,0.82)" : "rgba(214,205,240,0.78)";
    for (const [ox, oy, rr] of [[-0.55, 0.08, 0.55], [0, -0.12, 0.78], [0.55, 0.06, 0.6], [0.18, 0.16, 0.66]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * s, p.y + oy * s * 0.5, rr * s, rr * s * 0.42, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,226,190,0.55)";
    ctx.beginPath();
    ctx.ellipse(p.x - s * 0.12, p.y - s * 0.16, s * 0.55, s * 0.2, 0, 0, TAU);
    ctx.fill();
  }
}

export function drawPlaneChase(ctx, w, h, plane, time) {
  const cx = w / 2, cy = h * 0.66;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.82);
  const bob = Math.sin(time * 2.1) * 3;
  ctx.translate(0, bob);
  // Shadow of exhaust / slipstream particles is handled by caller.
  // Tailplane.
  poly(ctx, [{ x: -88, y: 34 }, { x: -18, y: 18 }, { x: 18, y: 18 }, { x: 88, y: 34 }, { x: 70, y: 46 }, { x: -70, y: 46 }], PALETTE.planeAccent);
  // Main wing with dihedral and wingtip lanterns.
  poly(ctx, [{ x: -238, y: -6 }, { x: -44, y: 16 }, { x: 44, y: 16 }, { x: 238, y: -6 }, { x: 226, y: 14 }, { x: -226, y: 14 }], "#fdfaf2");
  poly(ctx, [{ x: -238, y: -6 }, { x: -150, y: 4 }, { x: -150, y: 14 }, { x: -226, y: 14 }], PALETTE.planeAccent);
  poly(ctx, [{ x: 238, y: -6 }, { x: 150, y: 4 }, { x: 150, y: 14 }, { x: 226, y: 14 }], PALETTE.planeAccent);
  // Fuselage.
  const body = ctx.createLinearGradient(0, -46, 0, 58);
  body.addColorStop(0, "#ffffff"); body.addColorStop(0.55, PALETTE.planeBody); body.addColorStop(1, "#cbbfae");
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 8, 34, 58, 0, 0, TAU); ctx.fill();
  // Stripe and tail fin.
  ctx.fillStyle = "#1d6f8e";
  ctx.fillRect(-33, 26, 66, 9);
  poly(ctx, [{ x: -7, y: 34 }, { x: 0, y: -8 }, { x: 9, y: 34 }], PALETTE.planeAccent);
  // Canopy glass with sunset reflection.
  const glass = ctx.createLinearGradient(-18, -40, 18, 6);
  glass.addColorStop(0, "#bfeaff"); glass.addColorStop(0.5, "#2b6f9e"); glass.addColorStop(1, "#ffb45e");
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -22, 19, 26, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath(); ctx.ellipse(-7, -34, 6, 11, -0.4, 0, TAU); ctx.fill();
  // Propeller disc + spinner (front, peeking above the nose line).
  ctx.strokeStyle = "rgba(40,36,50,0.35)";
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, -52, 54, 13, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = "#2c2c38";
  ctx.beginPath(); ctx.arc(0, -50, 8, 0, TAU); ctx.fill();
  // Navigation lanterns: port red, starboard green, tail white.
  const blink = (Math.sin(time * 5) > 0.55) ? 1 : 0.35;
  for (const [x, y, color] of [[-238, 2, "#ff4d4d"], [238, 2, "#3dff8e"], [0, 58, "#ffffff"]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, 22);
    g.addColorStop(0, color); g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalAlpha = blink;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 22, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, 4.5, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

export function drawCockpit(ctx, w, h, plane, time) {
  // Glareshield and pillars frame the view; instruments live in hud.js.
  ctx.fillStyle = "#171a2e";
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.78);
  ctx.quadraticCurveTo(w * 0.5, h * 0.66, w, h * 0.78);
  ctx.lineTo(w, h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,180,94,0.20)";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.78);
  ctx.quadraticCurveTo(w * 0.5, h * 0.66, w, h * 0.78);
  ctx.lineTo(w, h * 0.795);
  ctx.quadraticCurveTo(w * 0.5, h * 0.675, 0, h * 0.795);
  ctx.closePath(); ctx.fill();
  for (const side of [0, 1]) {
    ctx.fillStyle = "#12152a";
    ctx.beginPath();
    const x0 = side ? w : 0, x1 = side ? w * 0.90 : w * 0.10;
    ctx.moveTo(x0, 0); ctx.lineTo(x1, 0); ctx.lineTo(side ? w * 0.99 : w * 0.01, h * 0.82); ctx.lineTo(x0, h * 0.82);
    ctx.closePath(); ctx.fill();
  }
  // Propeller blur arc.
  ctx.strokeStyle = "rgba(30,28,44,0.28)";
  ctx.lineWidth = 16;
  ctx.beginPath(); ctx.arc(w / 2, h * 0.60, h * 0.34, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  const a = time * 34;
  ctx.strokeStyle = "rgba(30,28,44,0.55)";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(w / 2 + Math.cos(a) * h * 0.30, h * 0.60 + Math.sin(a) * h * 0.30);
  ctx.lineTo(w / 2 - Math.cos(a) * h * 0.30, h * 0.60 - Math.sin(a) * h * 0.30);
  ctx.stroke();
  void plane;
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1) * 0.8;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawVignette(ctx, w, h, strength = 0.34) {
  const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  g.addColorStop(0, "rgba(10,8,30,0)");
  g.addColorStop(1, `rgba(10,8,30,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
