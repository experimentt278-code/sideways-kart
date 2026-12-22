// Perspective renderer for the kart chase camera.

import { PALETTE } from './config.js';

const CAMERA = {
  focalLength: 268,
  eyeLift: 118,
  horizon: 250,
  chaseDistance: 100,
};
const VIEW_DISTANCE = 2600;
const ROAD_SECTIONS = 96;
const ITEM_MAGENTA = '#ff2bd6';
const ITEM_EDGE = '#ffffff';

export function createCamera() {
  return { x: 0, y: 0, heading: 0, ready: false };
}

export function updateCamera(camera, track, kart, dt) {
  const road = track.frameAt(kart.progress);
  const target = {
    x: kart.x - road.tx * CAMERA.chaseDistance,
    y: kart.y - road.ty * CAMERA.chaseDistance,
    heading: Math.atan2(road.ty, road.tx),
  };

  if (!camera.ready) {
    camera.x = target.x;
    camera.y = target.y;
    camera.heading = target.heading;
    camera.ready = true;
    return camera;
  }

  const follow = Math.min(1, dt * 6.5);
  camera.x += (target.x - camera.x) * follow;
  camera.y += (target.y - camera.y) * follow;

  let turn = target.heading - camera.heading;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  camera.heading += turn * follow;
  return camera;
}

export function project(camera, width, height, x, y, lift = 0) {
  const dx = x - camera.x;
  const dy = y - camera.y;
  const cosHeading = Math.cos(camera.heading);
  const sinHeading = Math.sin(camera.heading);
  const forward = dx * cosHeading + dy * sinHeading;
  if (forward < 8) return null;

  const sideways = -dx * sinHeading + dy * cosHeading;
  const scale = CAMERA.focalLength / forward;
  return {
    x: width * 0.5 + sideways * scale,
    y: CAMERA.horizon + (CAMERA.eyeLift - lift) * scale,
    scale,
    forward,
  };
}

export function render(ctx, width, height, world) {
  const camera = world.camera;

  paintSky(ctx, width, height, camera);
  paintGround(ctx, width, height);
  paintRoad(ctx, width, height, camera, world.track, world.kart);
  paintItemBoxes(ctx, width, height, camera, world.items, world.time);
  paintTrackObjects(ctx, width, height, camera, world);
  paintTireSmoke(ctx, width, height, camera, world.particles);
  if (world.kart.boosting) paintBoostStreaks(ctx, width, height, world.time);
  paintVignette(ctx, width, height);
}

function paintSky(ctx, width, height, camera) {
  const sky = ctx.createLinearGradient(0, 0, 0, CAMERA.horizon + 60);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.62, PALETTE.skyLow);
  sky.addColorStop(1, PALETTE.haze);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, CAMERA.horizon + 60);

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

  ctx.fillStyle = PALETTE.hill;
  ctx.beginPath();
  ctx.moveTo(0, CAMERA.horizon + 8);
  for (let i = 0; i <= 8; i++) {
    const x = i * width / 8;
    const y = CAMERA.horizon - 40 - Math.sin(i * 1.7 + 0.6) * 34;
    ctx.quadraticCurveTo(
      x - width / 16,
      y,
      x,
      CAMERA.horizon - 6 - Math.cos(i) * 10,
    );
  }
  ctx.lineTo(width, CAMERA.horizon + 40);
  ctx.lineTo(0, CAMERA.horizon + 40);
  ctx.closePath();
  ctx.fill();
}

function paintGround(ctx, width, height) {
  const verge = ctx.createLinearGradient(0, CAMERA.horizon, 0, height);
  verge.addColorStop(0, PALETTE.vergeFar);
  verge.addColorStop(1, PALETTE.vergeNear);
  ctx.fillStyle = verge;
  ctx.fillRect(0, CAMERA.horizon, width, height - CAMERA.horizon);
}

function paintRoad(ctx, width, height, camera, track, kart) {
  const nearestProgress = kart.progress - CAMERA.chaseDistance + 14;
  const sectionLength = VIEW_DISTANCE / ROAD_SECTIONS;

  for (let section = ROAD_SECTIONS - 1; section >= 0; section--) {
    const startProgress = nearestProgress + section * sectionLength;
    const endProgress = nearestProgress + (section + 1) * sectionLength;
    const nearFrame = track.frameAt(startProgress);
    const farFrame = track.frameAt(endProgress);

    const nearLeft = pin(camera, width, height,
      nearFrame.x - nearFrame.nx * nearFrame.halfWidth,
      nearFrame.y - nearFrame.ny * nearFrame.halfWidth);
    const nearRight = pin(camera, width, height,
      nearFrame.x + nearFrame.nx * nearFrame.halfWidth,
      nearFrame.y + nearFrame.ny * nearFrame.halfWidth);
    const farRight = pin(camera, width, height,
      farFrame.x + farFrame.nx * farFrame.halfWidth,
      farFrame.y + farFrame.ny * farFrame.halfWidth);
    const farLeft = pin(camera, width, height,
      farFrame.x - farFrame.nx * farFrame.halfWidth,
      farFrame.y - farFrame.ny * farFrame.halfWidth);
    if (!nearLeft || !nearRight || !farRight || !farLeft) continue;

    const haze = Math.min(0.55, section / ROAD_SECTIONS);
    ctx.fillStyle = blend(PALETTE.asphalt, PALETTE.asphaltFar, haze);
    polygon(ctx, nearLeft, nearRight, farRight, farLeft);

    const grooveNearLeft = pin(camera, width, height,
      nearFrame.x - nearFrame.nx * nearFrame.halfWidth * 0.55,
      nearFrame.y - nearFrame.ny * nearFrame.halfWidth * 0.55);
    const grooveNearRight = pin(camera, width, height,
      nearFrame.x + nearFrame.nx * nearFrame.halfWidth * 0.55,
      nearFrame.y + nearFrame.ny * nearFrame.halfWidth * 0.55);
    const grooveFarRight = pin(camera, width, height,
      farFrame.x + farFrame.nx * farFrame.halfWidth * 0.55,
      farFrame.y + farFrame.ny * farFrame.halfWidth * 0.55);
    const grooveFarLeft = pin(camera, width, height,
      farFrame.x - farFrame.nx * farFrame.halfWidth * 0.55,
      farFrame.y - farFrame.ny * farFrame.halfWidth * 0.55);
    if (grooveNearLeft && grooveNearRight && grooveFarRight && grooveFarLeft) {
      ctx.fillStyle = PALETTE.groove;
      polygon(ctx, grooveNearLeft, grooveNearRight, grooveFarRight, grooveFarLeft);
    }

    for (let half = 0; half < 2; half++) {
      const fraction0 = half / 2;
      const fraction1 = (half + 1) / 2;
      const blockIndex = section * 2 + half;
      ctx.fillStyle = blockIndex % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
      paintKerb(
        ctx, camera, width, height, track,
        startProgress + sectionLength * fraction0,
        startProgress + sectionLength * fraction1,
        -1,
        34,
      );
      paintKerb(
        ctx, camera, width, height, track,
        startProgress + sectionLength * fraction0,
        startProgress + sectionLength * fraction1,
        1,
        34,
      );
    }

    if (section % 3 === 0) {
      const nearCenter = pin(camera, width, height, nearFrame.x, nearFrame.y);
      const farCenter = pin(camera, width, height, farFrame.x, farFrame.y);
      if (nearCenter && farCenter) {
        const nearWidth = clamp(7 * nearCenter.scale, 1, 9);
        const farWidth = clamp(7 * farCenter.scale, 1, 9);
        ctx.fillStyle = PALETTE.paint;
        polygon(
          ctx,
          { x: nearCenter.x - nearWidth, y: nearCenter.y },
          { x: nearCenter.x + nearWidth, y: nearCenter.y },
          { x: farCenter.x + farWidth, y: farCenter.y },
          { x: farCenter.x - farWidth, y: farCenter.y },
        );
      }
    }
  }

  paintStartLine(ctx, width, height, camera, track);
}

function paintKerb(ctx, camera, width, height, track, start, end, side, kerbWidth) {
  const nearFrame = track.frameAt(start);
  const farFrame = track.frameAt(end);
  const nearOuter = 1 + kerbWidth / Math.max(1, nearFrame.halfWidth);
  const farOuter = 1 + kerbWidth / Math.max(1, farFrame.halfWidth);

  const nearIn = pin(camera, width, height,
    nearFrame.x + nearFrame.nx * nearFrame.halfWidth * side,
    nearFrame.y + nearFrame.ny * nearFrame.halfWidth * side);
  const nearOut = pin(camera, width, height,
    nearFrame.x + nearFrame.nx * nearFrame.halfWidth * nearOuter * side,
    nearFrame.y + nearFrame.ny * nearFrame.halfWidth * nearOuter * side);
  const farIn = pin(camera, width, height,
    farFrame.x + farFrame.nx * farFrame.halfWidth * side,
    farFrame.y + farFrame.ny * farFrame.halfWidth * side);
  const farOut = pin(camera, width, height,
    farFrame.x + farFrame.nx * farFrame.halfWidth * farOuter * side,
    farFrame.y + farFrame.ny * farFrame.halfWidth * farOuter * side);
  if (!nearIn || !nearOut || !farIn || !farOut) return;
  polygon(ctx, nearIn, nearOut, farOut, farIn);
}

function paintStartLine(ctx, width, height, camera, track) {
  const lineProgress = track.startProgress;
  const lineFrame = track.frameAt(lineProgress);
  const backFrame = track.frameAt(lineProgress + 26);

  for (let column = 0; column < 14; column++) {
    const left = -1 + column * 2 / 14;
    const right = -1 + (column + 1) * 2 / 14;
    const frontLeft = pin(camera, width, height,
      lineFrame.x + lineFrame.nx * lineFrame.halfWidth * left,
      lineFrame.y + lineFrame.ny * lineFrame.halfWidth * left);
    const frontRight = pin(camera, width, height,
      lineFrame.x + lineFrame.nx * lineFrame.halfWidth * right,
      lineFrame.y + lineFrame.ny * lineFrame.halfWidth * right);
    const backRight = pin(camera, width, height,
      backFrame.x + backFrame.nx * backFrame.halfWidth * right,
      backFrame.y + backFrame.ny * backFrame.halfWidth * right);
    const backLeft = pin(camera, width, height,
      backFrame.x + backFrame.nx * backFrame.halfWidth * left,
      backFrame.y + backFrame.ny * backFrame.halfWidth * left);
    if (!frontLeft || !frontRight || !backRight || !backLeft) continue;

    ctx.fillStyle = column % 2 === 0 ? '#ffffff' : '#111318';
    polygon(ctx, frontLeft, frontRight, backRight, backLeft);
  }
}

function paintItemBoxes(ctx, width, height, camera, items, time) {
  const visible = items
    .map((item) => ({
      item,
      point: pin(camera, width, height, item.x, item.y, item.lift),
    }))
    .filter((entry) => entry.point && entry.point.forward < VIEW_DISTANCE)
    .sort((a, b) => b.point.forward - a.point.forward);

  for (const entry of visible) {
    const { item, point } = entry;
    const size = clamp(42 * point.scale, 5, 64);
    const half = size * 0.44;
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.translate(0, Math.sin(time * 2.6 + item.x * 0.01) * size * 0.16);

    ctx.fillStyle = ITEM_MAGENTA;
    ctx.strokeStyle = ITEM_EDGE;
    ctx.lineWidth = Math.max(1.5, size * 0.08);
    ctx.beginPath();
    ctx.rect(-half, -half, half * 2, half * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-half, -half);
    ctx.lineTo(-half * 0.6, -half * 1.42);
    ctx.lineTo(half * 1.4, -half * 1.42);
    ctx.lineTo(half, -half);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.itemGlyph;
    ctx.font = `900 ${Math.max(7, size * 0.72)}px "Helvetica Neue", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, size * 0.02);
    ctx.restore();
  }
}

function paintTrackObjects(ctx, width, height, camera, world) {
  const objects = [];

  for (const rival of world.rivals) {
    const point = pin(camera, width, height, rival.x, rival.y);
    if (point && point.forward < VIEW_DISTANCE) {
      objects.push({ type: 'rival', vehicle: rival, point });
    }
  }

  const playerPoint = pin(camera, width, height, world.kart.x, world.kart.y);
  if (playerPoint) {
    objects.push({ type: 'player', vehicle: world.kart, point: playerPoint });
  }

  objects.sort((a, b) => b.point.forward - a.point.forward);
  for (const object of objects) {
    const angle = object.vehicle.heading - camera.heading;
    const size = Math.max(
      3,
      (object.type === 'player' ? 92 : 74) * object.point.scale * 0.5,
    );
    if (object.type === 'player') {
      paintPlayerKart(ctx, object.point.x, object.point.y, size, angle, object.vehicle, world.time);
    } else {
      paintRivalKart(ctx, object.point.x, object.point.y, size, angle, object.vehicle);
    }
  }
}

function paintPlayerKart(ctx, x, y, size, angle, kart, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.3, size * 0.62, size * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(angle);

  paintRearTyre(ctx, -size * 0.42, size);
  paintRearTyre(ctx, size * 0.42, size);

  ctx.save();
  ctx.translate(size * 0.34, -size * 0.36);
  ctx.rotate(0.4);
  ctx.fillStyle = PALETTE.tyre;
  roundedBox(ctx, -size * 0.15, -size * 0.11, size * 0.3, size * 0.22, size * 0.07);
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(-size * 0.32, size * 0.14);
  ctx.lineTo(-size * 0.36, -size * 0.08);
  ctx.lineTo(-size * 0.26, -size * 0.36);
  ctx.lineTo(0, -size * 0.46);
  ctx.lineTo(size * 0.28, -size * 0.34);
  ctx.lineTo(size * 0.36, -size * 0.06);
  ctx.lineTo(size * 0.3, size * 0.16);
  ctx.lineTo(0, size * 0.22);
  ctx.closePath();
  ctx.fillStyle = PALETTE.kartRed;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = Math.max(1, size * 0.03);
  ctx.stroke();

  ctx.fillStyle = PALETTE.kartDeck;
  ctx.beginPath();
  ctx.moveTo(-size * 0.16, -size * 0.34);
  ctx.lineTo(0, -size * 0.42);
  ctx.lineTo(size * 0.17, -size * 0.32);
  ctx.lineTo(size * 0.11, size * 0.02);
  ctx.lineTo(-size * 0.11, size * 0.02);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#111318';
  ctx.beginPath();
  ctx.arc(0, -size * 0.16, size * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.itemGlyph;
  ctx.font = `900 ${Math.max(6, size * 0.19)}px "Helvetica Neue", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('7', 0, -size * 0.155);

  ctx.fillStyle = PALETTE.kartTrim;
  ctx.fillRect(-size * 0.34, -size * 0.48, size * 0.68, size * 0.06);
  ctx.fillStyle = PALETTE.kartRed;
  ctx.fillRect(-size * 0.34, -size * 0.51, size * 0.68, size * 0.04);

  ctx.save();
  ctx.rotate(0.12);
  ctx.fillStyle = '#1b1e24';
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.48, size * 0.17, size * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.helmet;
  ctx.beginPath();
  ctx.arc(0, -size * 0.6, size * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.kartRed;
  ctx.beginPath();
  ctx.arc(0, -size * 0.6, size * 0.15, Math.PI * 0.05, Math.PI * 0.95);
  ctx.fill();
  ctx.fillStyle = PALETTE.visor;
  roundedBox(ctx, -size * 0.1, -size * 0.64, size * 0.2, size * 0.07, size * 0.03);
  ctx.fill();
  ctx.restore();

  const firing = kart.boost > 0 && kart.boosting;
  const flameLength = (firing ? 0.42 : 0.14) * (1 + Math.sin(time * 40) * 0.12);
  const flame = ctx.createLinearGradient(0, size * 0.2, 0, size * (0.2 + flameLength));
  flame.addColorStop(0, 'rgba(255,214,102,0.95)');
  flame.addColorStop(1, 'rgba(255,45,45,0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(-size * 0.09, size * 0.2);
  ctx.lineTo(0, size * (0.2 + flameLength));
  ctx.lineTo(size * 0.09, size * 0.2);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function paintRearTyre(ctx, tx, size) {
  ctx.fillStyle = PALETTE.tyre;
  roundedBox(ctx, tx - size * 0.19, -size * 0.2, size * 0.38, size * 0.52, size * 0.1);
  ctx.fill();
  ctx.fillStyle = PALETTE.tyreRim;
  roundedBox(ctx, tx - size * 0.15, -size * 0.13, size * 0.3, size * 0.13, size * 0.05);
  ctx.fill();
}

function paintRivalKart(ctx, x, y, size, angle, rival) {
  const body = PALETTE.rival[rival.index % PALETTE.rival.length];
  const trim = PALETTE.rivalTrim[rival.index % PALETTE.rivalTrim.length];

  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.3, size * 0.6, size * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(angle);

  ctx.fillStyle = PALETTE.tyre;
  roundedBox(ctx, -size * 0.58, -size * 0.18, size * 0.34, size * 0.48, size * 0.09);
  ctx.fill();
  roundedBox(ctx, size * 0.24, -size * 0.18, size * 0.34, size * 0.48, size * 0.09);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-size * 0.3, size * 0.12);
  ctx.lineTo(-size * 0.34, -size * 0.3);
  ctx.lineTo(0, -size * 0.42);
  ctx.lineTo(size * 0.34, -size * 0.3);
  ctx.lineTo(size * 0.3, size * 0.12);
  ctx.lineTo(0, size * 0.2);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();

  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.moveTo(-size * 0.18, -size * 0.3);
  ctx.lineTo(0, -size * 0.38);
  ctx.lineTo(size * 0.18, -size * 0.3);
  ctx.lineTo(size * 0.12, -size * 0.06);
  ctx.lineTo(-size * 0.12, -size * 0.06);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = PALETTE.kartTrim;
  ctx.fillRect(-size * 0.32, -size * 0.44, size * 0.64, size * 0.05);
  ctx.fillStyle = PALETTE.helmet;
  ctx.beginPath();
  ctx.arc(0, -size * 0.52, size * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.visor;
  roundedBox(ctx, -size * 0.09, -size * 0.56, size * 0.18, size * 0.06, size * 0.03);
  ctx.fill();
  ctx.restore();
}

function paintTireSmoke(ctx, width, height, camera, particles) {
  if (!particles) return;
  const visible = particles
    .map((particle) => ({
      particle,
      point: pin(camera, width, height, particle.x, particle.y),
    }))
    .filter((entry) => entry.point && entry.point.forward < VIEW_DISTANCE)
    .sort((a, b) => b.point.forward - a.point.forward);

  for (const entry of visible) {
    const { particle, point } = entry;
    const radius = Math.max(2, particle.radius * point.scale);
    const alpha = Math.max(0, particle.life / particle.maxLife) * 0.5;
    const mist = ctx.createRadialGradient(point.x, point.y, 1, point.x, point.y, radius);
    mist.addColorStop(0, `rgba(255,255,255,${alpha})`);
    mist.addColorStop(0.6, `rgba(236,240,246,${alpha * 0.55})`);
    mist.addColorStop(1, 'rgba(220,226,235,0)');
    ctx.fillStyle = mist;
    ctx.beginPath();
    ctx.ellipse(point.x, point.y, radius * 1.25, radius * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintBoostStreaks(ctx, width, height, time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const centerX = width * 0.5;
  const centerY = height * 0.62;

  for (let ray = 0; ray < 18; ray++) {
    const angle = ray / 18 * Math.PI * 2 + Math.sin(ray * 3.1) * 0.2;
    const phase = (time * 2.4 + ray * 0.37) % 1;
    const inner = 150 + phase * 520;
    const outer = inner + 90 + phase * 120;
    ctx.globalAlpha = 0.55 * (1 - phase);
    ctx.beginPath();
    ctx.moveTo(centerX + Math.cos(angle) * inner, centerY + Math.sin(angle) * inner * 0.62);
    ctx.lineTo(centerX + Math.cos(angle) * outer, centerY + Math.sin(angle) * outer * 0.62);
    ctx.stroke();
  }
  ctx.restore();
}

function paintVignette(ctx, width, height) {
  const shade = ctx.createRadialGradient(
    width * 0.5,
    height * 0.72,
    height * 0.35,
    width * 0.5,
    height * 0.55,
    height * 1.1,
  );
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
}

function pin(camera, width, height, x, y, lift = 0) {
  return project(camera, width, height, x, y, lift);
}

function polygon(ctx, a, b, c, d) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fill();
}

function roundedBox(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function blend(first, second, amount) {
  const a = rgb(first);
  const b = rgb(second);
  const r = Math.round(a[0] + (b[0] - a[0]) * amount);
  const g = Math.round(a[1] + (b[1] - a[1]) * amount);
  const blue = Math.round(a[2] + (b[2] - a[2]) * amount);
  return `rgb(${r},${g},${blue})`;
}

function rgb(hexValue) {
  const digits = hexValue.replace('#', '');
  return [
    parseInt(digits.slice(0, 2), 16),
    parseInt(digits.slice(2, 4), 16),
    parseInt(digits.slice(4, 6), 16),
  ];
}
