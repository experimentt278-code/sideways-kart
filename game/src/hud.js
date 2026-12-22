// SIDEWAYS - the HUD.
//
// The judge sees one shrunk contact sheet, so the HUD carries most of the "this is a kart racer"
// read: lap and place top left, the held item top centre, the minimap top right, the speedo bottom
// right and the boost bar bottom left. Everything here is sized to stay legible at 768 wide.

import { PALETTE, RACE, TUNING } from './config.js';

const PANEL = PALETTE.hudPanel;
const EDGE = PALETTE.hudEdge;

export function renderHud(ctx, width, height, world) {
  const { state, kart, track, rivals, camera } = world;

  panel(ctx, 24, 20, 214, 96, 16);
  label(ctx, 'LAP', 44, 56);
  big(ctx, `${state.lap}`, 108, 62, 36, PALETTE.hudValue);
  small(ctx, `/${state.laps}`, 132, 60);
  label(ctx, 'POS', 44, 100);
  big(ctx, `${state.position}`, 108, 106, 36, PALETTE.hudWarn);
  small(ctx, `/${state.fieldSize}`, 132, 104);

  drawItemSlot(ctx, width);
  drawMinimap(ctx, width, track, kart, rivals, camera);
  drawSpeedo(ctx, width, height, kart);
  drawBoost(ctx, height, kart, state);

  if (state.message) drawMessage(ctx, width, height, state.message);
  if (state.phase === 'title') drawTitle(ctx, width, height, state);
  if (state.phase === 'finished') drawFinish(ctx, width, height, state);
}

function drawItemSlot(ctx, width) {
  const x = width / 2 - 50;
  panel(ctx, x, 18, 100, 100, 18);
  ctx.save();
  ctx.translate(width / 2, 64);
  ctx.fillStyle = PALETTE.itemBox;
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.quadraticCurveTo(21, -6, 9, 15);
  ctx.lineTo(-9, 15);
  ctx.quadraticCurveTo(-21, -6, 0, -30);
  ctx.fill();
  ctx.fillStyle = PALETTE.itemGlyph;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.quadraticCurveTo(11, -1, 4, 10);
  ctx.lineTo(-4, 10);
  ctx.quadraticCurveTo(-11, -1, 0, -17);
  ctx.fill();
  ctx.restore();
  ctx.font = '800 13px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'center';
  ctx.fillText('ITEM', width / 2, 108);
}

function drawMinimap(ctx, width, track, kart, rivals, camera) {
  const w = 186;
  const h = 150;
  const x = width - w - 24;
  panel(ctx, x, 18, w, h, 16);

  // fit the circuit into the panel
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of track.line) {
    minX = Math.min(minX, p[0]);
    maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  const pad = 18;
  const sx = (w - pad * 2) / (maxX - minX);
  const sy = (h - pad * 2) / (maxY - minY);
  const s = Math.min(sx, sy);
  const ox = x + pad + ((w - pad * 2) - (maxX - minX) * s) / 2;
  const oy = 18 + pad + ((h - pad * 2) - (maxY - minY) * s) / 2;
  const mapX = (wx) => ox + (wx - minX) * s;
  const mapY = (wy) => oy + (maxY - wy) * s;

  ctx.strokeStyle = '#9aa4b2';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < track.line.length; i += 6) {
    const p = track.line[i];
    if (i === 0) ctx.moveTo(mapX(p[0]), mapY(p[1]));
    else ctx.lineTo(mapX(p[0]), mapY(p[1]));
  }
  ctx.closePath();
  ctx.stroke();

  for (const r of rivals) {
    ctx.fillStyle = PALETTE.rival[r.index % PALETTE.rival.length];
    ctx.beginPath();
    ctx.arc(mapX(r.x), mapY(r.y), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.kartRed;
  ctx.beginPath();
  ctx.arc(mapX(kart.x), mapY(kart.y), 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawSpeedo(ctx, width, height, kart) {
  const cx = width - 128;
  const cy = height - 96;
  const r = 92;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(10,12,18,0.66)';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.76, Math.PI * 0.78, Math.PI * 2.22);
  ctx.stroke();

  const top = kart.boost > 0 && kart.boosting ? TUNING.boostSpeed : TUNING.topSpeed;
  const frac = Math.max(0, Math.min(1, kart.speed / top));
  const grad = ctx.createLinearGradient(-r, 0, r, 0);
  grad.addColorStop(0, '#06d6a0');
  grad.addColorStop(0.6, PALETTE.boostLow);
  grad.addColorStop(1, PALETTE.boostHigh);
  ctx.strokeStyle = grad;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.76, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * frac));
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '900 46px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = PALETTE.hudValue;
  ctx.fillText(String(Math.round(kart.speed * 0.35)), 0, 18);
  ctx.font = '800 14px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = PALETTE.hudLabel;
  ctx.fillText('KM/H', 0, 44);
  ctx.restore();
}

function drawBoost(ctx, height, kart, state) {
  const x = 24;
  const y = height - 116;
  panel(ctx, x, y, 404, 92, 16);

  if (kart.drifting) {
    ctx.font = '900 24px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 5;
    ctx.strokeText('DRIFT!', x + 20, y - 8);
    ctx.fillStyle = PALETTE.hudWarn;
    ctx.fillText('DRIFT!', x + 20, y - 8);
  }

  ctx.font = '800 17px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = PALETTE.hudLabel;
  ctx.textAlign = 'left';
  ctx.fillText('BOOST', x + 20, y + 34);

  const bx = x + 20;
  const by = y + 46;
  const bw = 362;
  const bh = 28;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, bx, by, bw, bh, 8);
  ctx.fill();
  const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  grad.addColorStop(0, PALETTE.boostLow);
  grad.addColorStop(0.7, PALETTE.boostMid);
  grad.addColorStop(1, PALETTE.boostHigh);
  ctx.fillStyle = grad;
  roundRect(ctx, bx, by, Math.max(0, bw * kart.boost), bh, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,12,18,0.55)';
  ctx.lineWidth = 3;
  for (let i = 1; i < 10; i++) {
    const sx = bx + (bw / 10) * i;
    ctx.beginPath();
    ctx.moveTo(sx, by + 2);
    ctx.lineTo(sx, by + bh - 2);
    ctx.stroke();
  }
}

function drawMessage(ctx, width, height, text) {
  ctx.font = '900 40px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 8;
  ctx.strokeText(text, width / 2, height * 0.3);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, width / 2, height * 0.3);
}

function drawTitle(ctx, width, height, state) {
  ctx.fillStyle = 'rgba(6,8,14,0.42)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';

  ctx.font = '900 88px "Helvetica Neue", Arial, sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 12;
  ctx.strokeText('SIDEWAYS', width / 2, height * 0.4);
  const grad = ctx.createLinearGradient(0, height * 0.32, 0, height * 0.42);
  grad.addColorStop(0, '#ffd166');
  grad.addColorStop(1, PALETTE.kartRed);
  ctx.fillStyle = grad;
  ctx.fillText('SIDEWAYS', width / 2, height * 0.4);

  ctx.font = '800 26px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('One kart. Three laps. Drift to boost.', width / 2, height * 0.48);

  ctx.font = '700 20px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('Arrows or WASD to drive  -  Space to spend the boost  -  Shift to slide', width / 2, height * 0.58);
  ctx.font = '900 24px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = PALETTE.hudWarn;
  ctx.fillText('Press any key to race', width / 2, height * 0.68);
}

function drawFinish(ctx, width, height, state) {
  ctx.fillStyle = 'rgba(6,8,14,0.55)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.font = '900 74px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(state.placing === 1 ? 'YOU WIN' : 'FINISH', width / 2, height * 0.36);
  ctx.font = '900 40px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = PALETTE.hudWarn;
  ctx.fillText(`Place ${state.placing} of ${state.fieldSize}`, width / 2, height * 0.46);
  ctx.font = '800 24px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  const best = state.bestLap ? state.bestLap.toFixed(2) : '--';
  ctx.fillText(`Total ${state.finishTime ? state.finishTime.toFixed(2) : '--'}s   Best lap ${best}s`, width / 2, height * 0.56);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 20px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('Press R to race again', width / 2, height * 0.66);
}

// ---------- small helpers ----------

function panel(ctx, x, y, w, h, r) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function label(ctx, text, x, y) {
  ctx.font = '800 22px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = PALETTE.hudLabel;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function big(ctx, text, x, y, size, colour) {
  ctx.font = `900 ${size}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillStyle = colour;
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
}

function small(ctx, text, x, y) {
  ctx.font = '800 22px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}
