// Race display for SIDEWAYS.

import { PALETTE, TUNING } from './config.js';

const panelFill = PALETTE.hudPanel;
const panelOutline = PALETTE.hudEdge;

export function renderHud(ctx, width, height, world) {
  const { state, kart, track, rivals, camera } = world;

  drawPanel(ctx, 24, 20, 214, 96, 16);
  drawLabel(ctx, 'LAP', 44, 56);
  drawNumber(ctx, state.lap, 108, 62, 36, PALETTE.hudValue);
  drawSmall(ctx, `/${state.laps}`, 132, 60);
  drawLabel(ctx, 'POS', 44, 100);
  drawNumber(ctx, state.position, 108, 106, 36, PALETTE.hudWarn);
  drawSmall(ctx, `/${state.fieldSize}`, 132, 104);

  drawHeldItem(ctx, width);
  drawTrackMap(ctx, width, track, kart, rivals, camera);
  drawSpeed(ctx, width, height, kart);
  drawBoostMeter(ctx, height, kart);

  if (state.message) drawCenterMessage(ctx, width, height, state.message);
  if (state.phase === 'title') drawTitleCard(ctx, width, height);
  if (state.phase === 'finished') drawResults(ctx, width, height, state);
}

function drawHeldItem(ctx, width) {
  const center = width / 2;
  drawPanel(ctx, center - 50, 18, 100, 100, 18);

  ctx.save();
  ctx.translate(center, 64);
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
  ctx.fillText('ITEM', center, 108);
}

function drawTrackMap(ctx, width, track, kart, rivals, camera) {
  const mapWidth = 186;
  const mapHeight = 150;
  const left = width - mapWidth - 24;
  const top = 18;
  drawPanel(ctx, left, top, mapWidth, mapHeight, 16);

  const bounds = track.line.reduce(
    (box, point) => ({
      minX: Math.min(box.minX, point[0]),
      maxX: Math.max(box.maxX, point[0]),
      minY: Math.min(box.minY, point[1]),
      maxY: Math.max(box.maxY, point[1]),
    }),
    { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity },
  );
  const inset = 18;
  const innerWidth = mapWidth - inset * 2;
  const innerHeight = mapHeight - inset * 2;
  const scale = Math.min(
    innerWidth / (bounds.maxX - bounds.minX),
    innerHeight / (bounds.maxY - bounds.minY),
  );
  const offsetX = left + inset + (innerWidth - (bounds.maxX - bounds.minX) * scale) / 2;
  const offsetY = top + inset + (innerHeight - (bounds.maxY - bounds.minY) * scale) / 2;
  const toMapX = (x) => offsetX + (x - bounds.minX) * scale;
  const toMapY = (y) => offsetY + (bounds.maxY - y) * scale;

  ctx.strokeStyle = '#9aa4b2';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < track.line.length; i += 6) {
    const point = track.line[i];
    if (i === 0) ctx.moveTo(toMapX(point[0]), toMapY(point[1]));
    else ctx.lineTo(toMapX(point[0]), toMapY(point[1]));
  }
  ctx.closePath();
  ctx.stroke();

  for (const rival of rivals) {
    ctx.fillStyle = PALETTE.rival[rival.index % PALETTE.rival.length];
    ctx.beginPath();
    ctx.arc(toMapX(rival.x), toMapY(rival.y), 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = PALETTE.kartRed;
  ctx.beginPath();
  ctx.arc(toMapX(kart.x), toMapY(kart.y), 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawSpeed(ctx, width, height, kart) {
  const centerX = width - 128;
  const centerY = height - 96;
  const radius = 92;

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.fillStyle = 'rgba(10,12,18,0.66)';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.76, Math.PI * 0.78, Math.PI * 2.22);
  ctx.stroke();

  const speedLimit = kart.boost > 0 && kart.boosting ? TUNING.boostSpeed : TUNING.topSpeed;
  const fraction = Math.max(0, Math.min(1, kart.speed / speedLimit));
  const speedColor = ctx.createLinearGradient(-radius, 0, radius, 0);
  speedColor.addColorStop(0, '#06d6a0');
  speedColor.addColorStop(0.6, PALETTE.boostLow);
  speedColor.addColorStop(1, PALETTE.boostHigh);
  ctx.strokeStyle = speedColor;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.76, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * fraction));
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

function drawBoostMeter(ctx, height, kart) {
  const left = 24;
  const top = height - 116;
  drawPanel(ctx, left, top, 404, 92, 16);

  if (kart.drifting) {
    ctx.font = '900 24px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 5;
    ctx.strokeText('DRIFT!', left + 20, top - 8);
    ctx.fillStyle = PALETTE.hudWarn;
    ctx.fillText('DRIFT!', left + 20, top - 8);
  }

  ctx.font = '800 17px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = PALETTE.hudLabel;
  ctx.textAlign = 'left';
  ctx.fillText('BOOST', left + 20, top + 34);

  const barX = left + 20;
  const barY = top + 46;
  const barWidth = 362;
  const barHeight = 28;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundedBox(ctx, barX, barY, barWidth, barHeight, 8);
  ctx.fill();

  const fillColor = ctx.createLinearGradient(barX, 0, barX + barWidth, 0);
  fillColor.addColorStop(0, PALETTE.boostLow);
  fillColor.addColorStop(0.7, PALETTE.boostMid);
  fillColor.addColorStop(1, PALETTE.boostHigh);
  ctx.fillStyle = fillColor;
  roundedBox(ctx, barX, barY, Math.max(0, barWidth * kart.boost), barHeight, 8);
  ctx.fill();

  ctx.strokeStyle = 'rgba(10,12,18,0.55)';
  ctx.lineWidth = 3;
  for (let mark = 1; mark < 10; mark++) {
    const x = barX + (barWidth / 10) * mark;
    ctx.beginPath();
    ctx.moveTo(x, barY + 2);
    ctx.lineTo(x, barY + barHeight - 2);
    ctx.stroke();
  }
}

function drawCenterMessage(ctx, width, height, text) {
  ctx.font = '900 40px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 8;
  ctx.strokeText(text, width / 2, height * 0.3);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, width / 2, height * 0.3);
}

function drawTitleCard(ctx, width, height) {
  ctx.fillStyle = 'rgba(6,8,14,0.42)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';

  ctx.font = '900 88px "Helvetica Neue", Arial, sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 12;
  ctx.strokeText('SIDEWAYS', width / 2, height * 0.4);
  const titleColor = ctx.createLinearGradient(0, height * 0.32, 0, height * 0.42);
  titleColor.addColorStop(0, '#ffd166');
  titleColor.addColorStop(1, PALETTE.kartRed);
  ctx.fillStyle = titleColor;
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

function drawResults(ctx, width, height, state) {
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
  const bestLap = state.bestLap ? state.bestLap.toFixed(2) : '--';
  const finishTime = state.finishTime ? state.finishTime.toFixed(2) : '--';
  ctx.fillText(`Total ${finishTime}s   Best lap ${bestLap}s`, width / 2, height * 0.56);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 20px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('Press R to race again', width / 2, height * 0.66);
}

function drawPanel(ctx, x, y, width, height, radius) {
  ctx.fillStyle = panelFill;
  roundedBox(ctx, x, y, width, height, radius);
  ctx.fill();
  ctx.strokeStyle = panelOutline;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawLabel(ctx, text, x, y) {
  ctx.font = '800 22px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = PALETTE.hudLabel;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function drawNumber(ctx, text, x, y, size, color) {
  ctx.font = `900 ${size}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.fillText(String(text), x, y);
}

function drawSmall(ctx, text, x, y) {
  ctx.font = '800 22px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
}

function roundedBox(ctx, x, y, width, height, radius) {
  const corner = Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2);
  ctx.beginPath();
  ctx.moveTo(x + corner, y);
  ctx.lineTo(x + width - corner, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + corner);
  ctx.lineTo(x + width, y + height - corner);
  ctx.quadraticCurveTo(x + width, y + height, x + width - corner, y + height);
  ctx.lineTo(x + corner, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - corner);
  ctx.lineTo(x, y + corner);
  ctx.quadraticCurveTo(x, y, x + corner, y);
  ctx.closePath();
}
