// SIDEWAYS - the frame.
//
// A pinhole camera sits just behind and above the kart, looking up the road. The camera follows the
// track's tangent rather than the kart's nose, so a sliding kart is visibly at an angle to the road
// it is on: that angle is the whole game, and the renderer's job is to keep it legible.
//
// Everything is drawn far to near. The road is a strip of quads between the two edges; kerbs, paint
// and the start line ride on it; karts, item boxes and smoke are sprites scaled by distance.

import { PALETTE, TUNING, TRACK } from './config.js';

const VIEW = { focal: 268, height: 118, horizon: 250, behind: 100, rise: 0 };
const ROAD_STEPS = 96; // quads drawn from the camera out to the fog
const DRAW_DISTANCE = 2600;

export function createCamera() {
  return { x: 0, y: 0, heading: 0, ready: false };
}

/** The camera chases the road under the kart, not the kart's nose. */
export function updateCamera(camera, track, kart, dt) {
  // Behind the kart in the direction the road runs under it, not behind a point on the line: a
  // sliding kart sits off the line, and the camera has to stay behind the kart itself.
  const f = track.frameAt(kart.progress);
  const wanted = {
    x: kart.x - f.tx * VIEW.behind,
    y: kart.y - f.ty * VIEW.behind,
    heading: Math.atan2(f.ty, f.tx),
  };
  if (!camera.ready) {
    camera.x = wanted.x;
    camera.y = wanted.y;
    camera.heading = wanted.heading;
    camera.ready = true;
    return camera;
  }
  const k = Math.min(1, dt * 6.5);
  camera.x += (wanted.x - camera.x) * k;
  camera.y += (wanted.y - camera.y) * k;
  let d = wanted.heading - camera.heading;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  camera.heading += d * k;
  return camera;
}

/** World point to screen, or null when it is behind the camera. */
export function project(camera, width, height, x, y, lift) {
  const dx = x - camera.x;
  const dy = y - camera.y;
  const cos = Math.cos(camera.heading);
  const sin = Math.sin(camera.heading);
  const forward = dx * cos + dy * sin;
  if (forward < 8) return null;
  const right = -dx * sin + dy * cos;
  const scale = VIEW.focal / forward;
  return {
    x: width / 2 + right * scale,
    y: VIEW.horizon + (VIEW.height - (lift || 0)) * scale,
    scale,
    forward,
  };
}

export function render(ctx, width, height, world) {
  const { track, kart, rivals, state, time, items, particles } = world;
  const camera = world.camera;
  drawSky(ctx, width, height, camera);
  drawTrack(ctx, width, height, camera, track, kart);
  drawItemBoxes(ctx, width, height, camera, items, time);
  drawSprites(ctx, width, height, camera, world, time);
  drawSmoke(ctx, width, height, camera, particles);
  if (kart.boosting) drawBoostStreaks(ctx, width, height, time);
  drawVignette(ctx, width, height);
}

// ---------- sky and the far verge ----------

function drawSky(ctx, width, height, camera) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.horizon + 60);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.62, PALETTE.skyLow);
  sky.addColorStop(1, PALETTE.haze);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, VIEW.horizon + 60);

  // the sun, off to the right of the road
  const sunX = width * 0.6 - Math.sin(camera.heading) * 150;
  const glow = ctx.createRadialGradient(sunX, 96, 40, sunX, 96, 140);
  glow.addColorStop(0, 'rgba(255,246,190,0.55)');
  glow.addColorStop(1, 'rgba(255,246,190,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sunX, 96, 140, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(sunX, 96, 52, 0, Math.PI * 2);
  ctx.fill();

  // hills on the horizon
  ctx.fillStyle = PALETTE.hill;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.horizon + 8);
  for (let i = 0; i <= 8; i++) {
    const x = (i / 8) * width;
    const y = VIEW.horizon - 40 - Math.sin(i * 1.7 + 0.6) * 34;
    ctx.quadraticCurveTo(x - width / 16, y, x, VIEW.horizon - 6 - Math.cos(i) * 10);
  }
  ctx.lineTo(width, VIEW.horizon + 40);
  ctx.lineTo(0, VIEW.horizon + 40);
  ctx.closePath();
  ctx.fill();
}

// ---------- the road ----------

function drawTrack(ctx, width, height, camera, track, kart) {
  // the verge under everything, so no sky shows through the ground
  const verge = ctx.createLinearGradient(0, VIEW.horizon, 0, height);
  verge.addColorStop(0, PALETTE.vergeFar);
  verge.addColorStop(1, PALETTE.vergeNear);
  ctx.fillStyle = verge;
  ctx.fillRect(0, VIEW.horizon, width, height - VIEW.horizon);

  // start a little ahead of the camera itself, so the road reaches the bottom of the frame
  const base = kart.progress - VIEW.behind + 14;
  const step = DRAW_DISTANCE / ROAD_STEPS;

  // far to near, so each nearer quad paints over the one behind it
  for (let i = ROAD_STEPS - 1; i >= 0; i--) {
    const p0 = base + i * step;
    const p1 = base + (i + 1) * step;
    const a = track.frameAt(p0);
    const b = track.frameAt(p1);
    const aL = project(camera, width, height, a.x - a.nx * a.halfWidth, a.y - a.ny * a.halfWidth);
    const aR = project(camera, width, height, a.x + a.nx * a.halfWidth, a.y + a.ny * a.halfWidth);
    const bL = project(camera, width, height, b.x - b.nx * b.halfWidth, b.y - b.ny * b.halfWidth);
    const bR = project(camera, width, height, b.x + b.nx * b.halfWidth, b.y + b.ny * b.halfWidth);
    if (!aL || !aR || !bL || !bR) continue;

    // asphalt, lighter with distance for haze
    const haze = Math.min(0.55, i / ROAD_STEPS);
    ctx.fillStyle = mix(PALETTE.asphalt, PALETTE.asphaltFar, haze);
    quad(ctx, aL, aR, bR, bL);

    // the racing groove: a darker band down the middle
    const gaL = project(camera, width, height, a.x - a.nx * a.halfWidth * 0.55, a.y - a.ny * a.halfWidth * 0.55);
    const gaR = project(camera, width, height, a.x + a.nx * a.halfWidth * 0.55, a.y + a.ny * a.halfWidth * 0.55);
    const gbL = project(camera, width, height, b.x - b.nx * b.halfWidth * 0.55, b.y - b.ny * b.halfWidth * 0.55);
    const gbR = project(camera, width, height, b.x + b.nx * b.halfWidth * 0.55, b.y + b.ny * b.halfWidth * 0.55);
    if (gaL && gaR && gbL && gbR) {
      ctx.fillStyle = PALETTE.groove;
      quad(ctx, gaL, gaR, gbR, gbL);
    }

    // kerbs: red and white blocks, two per step
    const kerbWidth = 34;
    for (let k = 0; k < 2; k++) {
      const t0 = k / 2;
      const t1 = (k + 1) / 2;
      const seg = i * 2 + k;
      ctx.fillStyle = seg % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
      drawKerb(ctx, camera, width, height, track, p0 + step * t0, p0 + step * t1, -1, kerbWidth);
      drawKerb(ctx, camera, width, height, track, p0 + step * t0, p0 + step * t1, 1, kerbWidth);
    }

    // centre dashes on the straight bits
    if (i % 3 === 0) {
      const c0 = project(camera, width, height, a.x, a.y);
      const c1 = project(camera, width, height, b.x, b.y);
      if (c0 && c1) {
        const w0 = Math.max(1, Math.min(9, 7 * c0.scale));
        const w1 = Math.max(1, Math.min(9, 7 * c1.scale));
        ctx.fillStyle = PALETTE.paint;
        quad(ctx, { x: c0.x - w0, y: c0.y }, { x: c0.x + w0, y: c0.y }, { x: c1.x + w1, y: c1.y }, { x: c1.x - w1, y: c1.y });
      }
    }
  }

  drawStartLine(ctx, width, height, camera, track);
}

function drawKerb(ctx, camera, width, height, track, p0, p1, side, kerbWidth) {
  const a = track.frameAt(p0);
  const b = track.frameAt(p1);
  const inner = 1;
  const outer = 1 + kerbWidth / Math.max(1, a.halfWidth);
  const outerB = 1 + kerbWidth / Math.max(1, b.halfWidth);
  const aIn = project(camera, width, height, a.x + a.nx * a.halfWidth * inner * side, a.y + a.ny * a.halfWidth * inner * side);
  const aOut = project(camera, width, height, a.x + a.nx * a.halfWidth * outer * side, a.y + a.ny * a.halfWidth * outer * side);
  const bIn = project(camera, width, height, b.x + b.nx * b.halfWidth * inner * side, b.y + b.ny * b.halfWidth * inner * side);
  const bOut = project(camera, width, height, b.x + b.nx * b.halfWidth * outerB * side, b.y + b.ny * b.halfWidth * outerB * side);
  if (!aIn || !aOut || !bIn || !bOut) return;
  quad(ctx, aIn, aOut, bOut, bIn);
}

function drawStartLine(ctx, width, height, camera, track) {
  const p = track.startProgress;
  const f = track.frameAt(p);
  const cols = 14;
  for (let c = 0; c < cols; c++) {
    const t0 = -1 + (c / cols) * 2;
    const t1 = -1 + ((c + 1) / cols) * 2;
    const a0 = project(camera, width, height, f.x + f.nx * f.halfWidth * t0, f.y + f.ny * f.halfWidth * t0);
    const a1 = project(camera, width, height, f.x + f.nx * f.halfWidth * t1, f.y + f.ny * f.halfWidth * t1);
    const back = track.frameAt(p + 26);
    const b0 = project(camera, width, height, back.x + back.nx * back.halfWidth * t0, back.y + back.ny * back.halfWidth * t0);
    const b1 = project(camera, width, height, back.x + back.nx * back.halfWidth * t1, back.y + back.ny * back.halfWidth * t1);
    if (!a0 || !a1 || !b0 || !b1) continue;
    ctx.fillStyle = c % 2 === 0 ? '#ffffff' : '#111318';
    quad(ctx, a0, a1, b1, b0);
  }
}

// ---------- item boxes ----------

function drawItemBoxes(ctx, width, height, camera, items, time) {
  const sorted = items
    .map((it) => ({ it, p: project(camera, width, height, it.x, it.y, it.lift) }))
    .filter((e) => e.p && e.p.forward < DRAW_DISTANCE)
    .sort((a, b) => b.p.forward - a.p.forward);

  for (const { it, p } of sorted) {
    const s = Math.min(64, Math.max(5, 42 * p.scale));
    ctx.save();
    ctx.translate(p.x, p.y);
    // a bob and a slow spin, so a still frame still reads as something you pick up
    const bob = Math.sin(time * 2.6 + it.x * 0.01) * s * 0.16;
    ctx.translate(0, bob);
    const h = s * 0.44;
    // a cube: front face, a lifted top and a lit edge, so it reads as a thing to pick up
    ctx.fillStyle = PALETTE.itemBox;
    ctx.strokeStyle = PALETTE.itemBoxEdge;
    ctx.lineWidth = Math.max(1.5, s * 0.08);
    ctx.beginPath();
    ctx.rect(-h, -h, h * 2, h * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-h, -h);
    ctx.lineTo(-h * 0.6, -h * 1.42);
    ctx.lineTo(h * 1.4, -h * 1.42);
    ctx.lineTo(h, -h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.itemGlyph;
    ctx.font = `900 ${Math.max(7, s * 0.72)}px "Helvetica Neue", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, s * 0.02);
    ctx.restore();
  }
}

// ---------- karts ----------

function drawSprites(ctx, width, height, camera, world, time) {
  const { kart, rivals, state } = world;
  const list = [];

  for (const r of rivals) {
    const p = project(camera, width, height, r.x, r.y, 0);
    if (p && p.forward < DRAW_DISTANCE) list.push({ kind: 'rival', ref: r, p });
  }
  const kp = project(camera, width, height, kart.x, kart.y, 0);
  if (kp) list.push({ kind: 'player', ref: kart, p: kp });

  list.sort((a, b) => b.p.forward - a.p.forward);
  for (const entry of list) {
    const relative = entry.kind === 'player' ? entry.ref.heading : entry.ref.heading;
    const angle = relative - camera.heading;
    const size = entry.kind === 'player' ? 92 : 74;
    const s = Math.max(3, size * entry.p.scale * 0.5);
    if (entry.kind === 'player') drawPlayerKart(ctx, entry.p.x, entry.p.y, s, angle, entry.ref, time);
    else drawRivalKart(ctx, entry.p.x, entry.p.y, s, angle, entry.ref);
  }
}

/** Our kart from behind: fat rear tyres, a deck with the number, the driver leaning into the slide. */
function drawPlayerKart(ctx, x, y, s, angle, kart, time) {
  ctx.save();
  ctx.translate(x, y);
  // shadow stays flat on the road while the body turns
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.3, s * 0.62, s * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(angle);

  const tyre = (tx) => {
    ctx.fillStyle = PALETTE.tyre;
    roundRect(ctx, tx - s * 0.19, -s * 0.2, s * 0.38, s * 0.52, s * 0.1);
    ctx.fill();
    ctx.fillStyle = PALETTE.tyreRim;
    roundRect(ctx, tx - s * 0.15, -s * 0.13, s * 0.3, s * 0.13, s * 0.05);
    ctx.fill();
  };
  tyre(-s * 0.42);
  tyre(s * 0.42);

  // front wheel turned into the slide, poking out past the right pod
  ctx.save();
  ctx.translate(s * 0.34, -s * 0.36);
  ctx.rotate(0.4);
  ctx.fillStyle = PALETTE.tyre;
  roundRect(ctx, -s * 0.15, -s * 0.11, s * 0.3, s * 0.22, s * 0.07);
  ctx.fill();
  ctx.restore();

  // chassis
  ctx.beginPath();
  ctx.moveTo(-s * 0.32, s * 0.14);
  ctx.lineTo(-s * 0.36, -s * 0.08);
  ctx.lineTo(-s * 0.26, -s * 0.36);
  ctx.lineTo(0, -s * 0.46);
  ctx.lineTo(s * 0.28, -s * 0.34);
  ctx.lineTo(s * 0.36, -s * 0.06);
  ctx.lineTo(s * 0.3, s * 0.16);
  ctx.lineTo(0, s * 0.22);
  ctx.closePath();
  ctx.fillStyle = PALETTE.kartRed;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.stroke();

  // deck and number
  ctx.fillStyle = PALETTE.kartDeck;
  ctx.beginPath();
  ctx.moveTo(-s * 0.16, -s * 0.34);
  ctx.lineTo(0, -s * 0.42);
  ctx.lineTo(s * 0.17, -s * 0.32);
  ctx.lineTo(s * 0.11, s * 0.02);
  ctx.lineTo(-s * 0.11, s * 0.02);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#111318';
  ctx.beginPath();
  ctx.arc(0, -s * 0.16, s * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.itemGlyph;
  ctx.font = `900 ${Math.max(6, s * 0.19)}px "Helvetica Neue", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('7', 0, -s * 0.155);

  // rear wing
  ctx.fillStyle = PALETTE.kartTrim;
  ctx.fillRect(-s * 0.34, -s * 0.48, s * 0.68, s * 0.06);
  ctx.fillStyle = PALETTE.kartRed;
  ctx.fillRect(-s * 0.34, -s * 0.51, s * 0.68, s * 0.04);

  // driver
  ctx.save();
  ctx.rotate(0.12);
  ctx.fillStyle = '#1b1e24';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.48, s * 0.17, s * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.helmet;
  ctx.beginPath();
  ctx.arc(0, -s * 0.6, s * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.kartRed;
  ctx.beginPath();
  ctx.arc(0, -s * 0.6, s * 0.15, Math.PI * 0.05, Math.PI * 0.95);
  ctx.fill();
  ctx.fillStyle = PALETTE.visor;
  roundRect(ctx, -s * 0.1, -s * 0.64, s * 0.2, s * 0.07, s * 0.03);
  ctx.fill();
  ctx.restore();

  // the flame, brighter and longer while the boost is being spent
  const firing = kart.boost > 0 && kart.boosting;
  const flame = (firing ? 0.42 : 0.14) * (1 + Math.sin(time * 40) * 0.12);
  const g = ctx.createLinearGradient(0, s * 0.2, 0, s * (0.2 + flame));
  g.addColorStop(0, 'rgba(255,214,102,0.95)');
  g.addColorStop(1, 'rgba(255,45,45,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-s * 0.09, s * 0.2);
  ctx.lineTo(0, s * (0.2 + flame));
  ctx.lineTo(s * 0.09, s * 0.2);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawRivalKart(ctx, x, y, s, angle, rival) {
  const colour = PALETTE.rival[rival.index % PALETTE.rival.length];
  const trim = PALETTE.rivalTrim[rival.index % PALETTE.rivalTrim.length];
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.3, s * 0.6, s * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(angle);
  ctx.fillStyle = PALETTE.tyre;
  roundRect(ctx, -s * 0.58, -s * 0.18, s * 0.34, s * 0.48, s * 0.09);
  ctx.fill();
  roundRect(ctx, s * 0.24, -s * 0.18, s * 0.34, s * 0.48, s * 0.09);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 0.3, s * 0.12);
  ctx.lineTo(-s * 0.34, -s * 0.3);
  ctx.lineTo(0, -s * 0.42);
  ctx.lineTo(s * 0.34, -s * 0.3);
  ctx.lineTo(s * 0.3, s * 0.12);
  ctx.lineTo(0, s * 0.2);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.moveTo(-s * 0.18, -s * 0.3);
  ctx.lineTo(0, -s * 0.38);
  ctx.lineTo(s * 0.18, -s * 0.3);
  ctx.lineTo(s * 0.12, -s * 0.06);
  ctx.lineTo(-s * 0.12, -s * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.kartTrim;
  ctx.fillRect(-s * 0.32, -s * 0.44, s * 0.64, s * 0.05);
  ctx.fillStyle = PALETTE.helmet;
  ctx.beginPath();
  ctx.arc(0, -s * 0.52, s * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.visor;
  roundRect(ctx, -s * 0.09, -s * 0.56, s * 0.18, s * 0.06, s * 0.03);
  ctx.fill();
  ctx.restore();
}

// ---------- smoke ----------

function drawSmoke(ctx, width, height, camera, particles) {
  if (!particles) return;
  const sorted = particles
    .map((p) => ({ p, s: project(camera, width, height, p.x, p.y, 0) }))
    .filter((e) => e.s && e.s.forward < DRAW_DISTANCE)
    .sort((a, b) => b.s.forward - a.s.forward);

  for (const { p, s } of sorted) {
    const r = Math.max(2, p.radius * s.scale);
    const alpha = Math.max(0, p.life / p.maxLife) * 0.5;
    const grad = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, r);
    grad.addColorStop(0, `rgba(255,255,255,${alpha})`);
    grad.addColorStop(0.6, `rgba(236,240,246,${alpha * 0.55})`);
    grad.addColorStop(1, 'rgba(220,226,235,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, r * 1.25, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------- helpers ----------

function quad(ctx, a, b, c, d) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function mix(a, b, t) {
  const pa = hex(a);
  const pb = hex(b);
  const r = Math.round(pa[0] + (pb[0] - pa[0]) * t);
  const g = Math.round(pa[1] + (pb[1] - pa[1]) * t);
  const bl = Math.round(pa[2] + (pb[2] - pa[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

function hex(c) {
  const s = c.replace('#', '');
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}

/** Streaks that fly outward from the middle while the boost is being spent: the frame's own motion. */
function drawBoostStreaks(ctx, width, height, time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const cx = width / 2;
  const cy = height * 0.62;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + Math.sin(i * 3.1) * 0.2;
    const phase = (time * 2.4 + i * 0.37) % 1;
    const r0 = 150 + phase * 520;
    const r1 = r0 + 90 + phase * 120;
    ctx.globalAlpha = 0.55 * (1 - phase);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.62);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.62);
    ctx.stroke();
  }
  ctx.restore();
}

function drawVignette(ctx, width, height) {
  const v = ctx.createRadialGradient(width / 2, height * 0.72, height * 0.35, width / 2, height * 0.55, height * 1.1);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, width, height);
}
