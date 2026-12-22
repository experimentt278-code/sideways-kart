const VIEW_DISTANCE = 2600;
const FOCAL_LENGTH = 560;
const ROAD_STEP = 48;
const TAU = Math.PI * 2;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function modulo(value, divisor) {
  return divisor > 0 ? ((value % divisor) + divisor) % divisor : 0;
}

function finite(value, fallback = 0) {
  return Number.isFinite(value) ? value : fallback;
}

function createCamera() {
  return {
    x: 0,
    y: 0,
    tx: 1,
    ty: 0,
    progress: 0,
    height: 300,
    followDistance: 470,
    horizon: 118,
    initialized: false,
  };
}

function updateCamera(camera, track, kart, dt) {
  if (!camera || !track || !kart) return camera;
  const projection = track.project(kart.x, kart.y);
  if (!projection) return camera;

  const progress = finite(projection.progress);
  const frame = track.frameAt(progress);
  if (!frame) return camera;

  const followDistance = camera.followDistance || 470;
  const targetX = kart.x - frame.tx * followDistance;
  const targetY = kart.y - frame.ty * followDistance;
  const blend = camera.initialized
    ? 1 - Math.exp(-Math.max(0, finite(dt)) * 4.2)
    : 1;

  camera.x += (targetX - camera.x) * blend;
  camera.y += (targetY - camera.y) * blend;
  camera.progress = progress - followDistance;
  camera.tx += (frame.tx - camera.tx) * blend;
  camera.ty += (frame.ty - camera.ty) * blend;
  const tangentLength = Math.hypot(camera.tx, camera.ty) || 1;
  camera.tx /= tangentLength;
  camera.ty /= tangentLength;
  camera.initialized = true;
  return camera;
}

function project(camera, width, height, x, y, lift = 0) {
  const dx = x - camera.x;
  const dy = y - camera.y;
  const forward = dx * camera.tx + dy * camera.ty;
  const lateral = -dx * camera.ty + dy * camera.tx;
  const depth = forward + 1;
  const scale = FOCAL_LENGTH / Math.max(depth, 1);
  return {
    x: width * 0.5 + lateral * scale,
    y: camera.horizon + (camera.height - finite(lift)) * scale,
    depth: forward,
    scale,
  };
}

function quad(ctx, a, b, c, d, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fill();
}

function drawBackdrop(ctx, width, height, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.68);
  sky.addColorStop(0, "#102e60");
  sky.addColorStop(0.52, "#2472a0");
  sky.addColorStop(1, "#e5ad76");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const sunX = width * 0.76;
  const sunY = height * 0.19;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, height * 0.25);
  sunGlow.addColorStop(0, "rgba(255,230,167,0.82)");
  sunGlow.addColorStop(0.16, "rgba(255,207,130,0.28)");
  sunGlow.addColorStop(1, "rgba(255,207,130,0)");
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, width, height * 0.54);
  ctx.fillStyle = "#ffe6b0";
  ctx.beginPath();
  ctx.arc(sunX, sunY, height * 0.045, 0, TAU);
  ctx.fill();

  function ridge(base, amplitude, color, phase, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let i = 0; i <= points; i += 1) {
      const x = (width * i) / points;
      const wave = Math.sin(i * 1.53 + phase) * amplitude * 0.38
        + Math.sin(i * 0.67 + phase * 1.7) * amplitude * 0.62;
      const drift = Math.sin(time * 0.03 + i * 0.24) * 2;
      ctx.lineTo(x, base + wave + drift);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  }

  ridge(height * 0.33, height * 0.055, "#745c72", 0.5, 28);
  ridge(height * 0.39, height * 0.042, "#3d5969", 2.2, 34);
  ridge(height * 0.44, height * 0.024, "#244e4c", 1.1, 42);
  ctx.fillStyle = "#347146";
  ctx.fillRect(0, height * 0.45, width, height * 0.55);
}

function trackPoint(track, progress, offset) {
  const frame = track.frameAt(progress);
  return {
    x: frame.x + frame.nx * offset,
    y: frame.y + frame.ny * offset,
  };
}

function drawRoad(ctx, camera, track, width, height) {
  const segments = [];
  for (let distance = 28; distance <= VIEW_DISTANCE + ROAD_STEP; distance += ROAD_STEP) {
    const progress = camera.progress + distance;
    const frame = track.frameAt(progress);
    const left = project(
      camera, width, height,
      frame.x + frame.nx * frame.halfWidth,
      frame.y + frame.ny * frame.halfWidth,
    );
    const right = project(
      camera, width, height,
      frame.x - frame.nx * frame.halfWidth,
      frame.y - frame.ny * frame.halfWidth,
    );
    const vergeLeft = project(
      camera, width, height,
      frame.x + frame.nx * frame.halfWidth * 1.12,
      frame.y + frame.ny * frame.halfWidth * 1.12,
    );
    const vergeRight = project(
      camera, width, height,
      frame.x - frame.nx * frame.halfWidth * 1.12,
      frame.y - frame.ny * frame.halfWidth * 1.12,
    );
    const centre = project(camera, width, height, frame.x, frame.y);
    segments.push({ distance, progress, frame, left, right, vergeLeft, vergeRight, centre });
  }

  for (let i = segments.length - 1; i > 0; i -= 1) {
    const far = segments[i];
    const near = segments[i - 1];
    if (far.left.depth <= 1 || near.left.depth <= 1) continue;

    const band = Math.floor(far.progress / 180) % 2;
    quad(ctx, far.vergeLeft, far.left, near.left, near.vergeLeft, band ? "#3d8b45" : "#438f48");
    quad(ctx, far.right, far.vergeRight, near.vergeRight, near.right, band ? "#3d8b45" : "#438f48");

    quad(ctx, far.left, far.right, near.right, near.left, band ? "#24282d" : "#202429");
    quad(ctx, far.left, far.right, near.right, near.left, "rgba(255,255,255,0.018)");

    const stripe = Math.floor(far.progress / 24) % 2 === 0;
    if (stripe) {
      const curbOffset = far.frame.halfWidth * 0.92;
      const nearCurbOffset = near.frame.halfWidth * 0.92;
      const fl = trackPoint(track, far.progress, curbOffset);
      const fr = trackPoint(track, far.progress, -curbOffset);
      const nl = trackPoint(track, near.progress, nearCurbOffset);
      const nr = trackPoint(track, near.progress, -nearCurbOffset);
      const fli = project(camera, width, height, fl.x, fl.y);
      const fri = project(camera, width, height, fr.x, fr.y);
      const nli = project(camera, width, height, nl.x, nl.y);
      const nri = project(camera, width, height, nr.x, nr.y);
      const curbColor = Math.floor(far.progress / 96) % 2 ? "#f5f0e9" : "#e43d38";
      quad(ctx, far.left, fli, nli, near.left, curbColor);
      quad(ctx, fri, far.right, near.right, nri, curbColor);
    }

    if (Math.floor(far.progress / 150) !== Math.floor(near.progress / 150)) {
      const dashWidth = 12;
      const a = trackPoint(track, far.progress, dashWidth);
      const b = trackPoint(track, far.progress, -dashWidth);
      const c = trackPoint(track, near.progress, -dashWidth);
      const d = trackPoint(track, near.progress, dashWidth);
      quad(
        ctx,
        project(camera, width, height, a.x, a.y),
        project(camera, width, height, b.x, b.y),
        project(camera, width, height, c.x, c.y),
        project(camera, width, height, d.x, d.y),
        "rgba(247,237,203,0.78)",
      );
    }
  }

  drawStartLine(ctx, camera, track, width, height);
  return segments;
}

function drawStartLine(ctx, camera, track, width, height) {
  const total = track.totalLength;
  if (!(total > 0)) return;
  let distance = modulo((track.startProgress || 0) - camera.progress, total);
  if (distance < 32) distance += total;
  if (distance > VIEW_DISTANCE) return;

  const progress = camera.progress + distance;
  const frame = track.frameAt(progress);
  const cells = 16;
  const cellWidth = (frame.halfWidth * 2) / cells;
  for (let i = 0; i < cells; i += 1) {
    const start = -frame.halfWidth + i * cellWidth;
    const a = trackPoint(track, progress - 9, start);
    const b = trackPoint(track, progress - 9, start + cellWidth);
    const c = trackPoint(track, progress + 9, start + cellWidth);
    const d = trackPoint(track, progress + 9, start);
    quad(
      ctx,
      project(camera, width, height, a.x, a.y),
      project(camera, width, height, b.x, b.y),
      project(camera, width, height, c.x, c.y),
      project(camera, width, height, d.x, d.y),
      (i + Math.floor(progress / 18)) % 2 ? "#f4f0e7" : "#202329",
    );
  }
}

function drawItemBox(ctx, camera, width, height, item, time) {
  if (!item || !Number.isFinite(item.x) || !Number.isFinite(item.y)) return;
  const bob = Math.sin(time * 3.2 + finite(item.phase)) * 13 + 36;
  const p = project(camera, width, height, item.x, item.y, bob);
  if (p.depth < 30 || p.depth > VIEW_DISTANCE || p.scale < 0.08) return;
  const size = clamp(p.scale * 94, 10, 112);
  const spin = Math.sin(time * 1.8 + finite(item.phase)) * 0.1;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(spin);
  ctx.shadowColor = "#ff2be0";
  ctx.shadowBlur = clamp(size * 0.58, 4, 28);
  ctx.fillStyle = "#ff16cb";
  ctx.beginPath();
  ctx.moveTo(-size * 0.5, -size * 0.36);
  ctx.lineTo(-size * 0.22, -size * 0.57);
  ctx.lineTo(size * 0.5, -size * 0.36);
  ctx.lineTo(size * 0.2, -size * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#d300b0";
  ctx.beginPath();
  ctx.moveTo(size * 0.2, -size * 0.12);
  ctx.lineTo(size * 0.5, -size * 0.36);
  ctx.lineTo(size * 0.5, size * 0.34);
  ctx.lineTo(size * 0.2, size * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ff4de0";
  ctx.fillRect(-size * 0.5, -size * 0.36, size * 0.7, size * 0.94);
  ctx.strokeStyle = "#ffb5f2";
  ctx.lineWidth = Math.max(1, size * 0.055);
  ctx.strokeRect(-size * 0.5, -size * 0.36, size * 0.7, size * 0.94);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#fff8ff";
  ctx.font = `900 ${Math.max(8, size * 0.65)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("?", -size * 0.16, size * 0.09);
  ctx.restore();
}

function drawKart(ctx, camera, width, height, kart, options = {}) {
  if (!kart || !Number.isFinite(kart.x) || !Number.isFinite(kart.y)) return null;
  const p = project(camera, width, height, kart.x, kart.y, 0);
  if (p.depth < 35 || p.depth > VIEW_DISTANCE) return null;

  const angle = finite(kart.angle);
  const nose = project(
    camera, width, height,
    kart.x + Math.cos(angle) * 100,
    kart.y + Math.sin(angle) * 100,
  );
  const screenAngle = Math.atan2(nose.y - p.y, nose.x - p.x) + Math.PI / 2;
  const scale = clamp(p.scale, 0.11, 2.2);
  const unit = clamp(scale, 0.14, 1.65);
  const widthPx = 106 * unit;
  const lengthPx = 148 * unit;
  const player = Boolean(options.player);
  const color = options.color || "#ff6425";
  const speed = Math.hypot(finite(kart.vx), finite(kart.vy));
  const drifting = Boolean(kart.sliding) && speed > 30;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(screenAngle);

  if (player && options.boosting) {
    const flameLength = 34 * unit + Math.sin(options.time * 38) * 7 * unit;
    const flame = ctx.createLinearGradient(0, lengthPx * 0.43, 0, lengthPx * 0.43 + flameLength);
    flame.addColorStop(0, "#fff8a0");
    flame.addColorStop(0.34, "#ffd12d");
    flame.addColorStop(1, "rgba(255,80,31,0)");
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-widthPx * 0.16, lengthPx * 0.42);
    ctx.lineTo(0, lengthPx * 0.42 + flameLength);
    ctx.lineTo(widthPx * 0.16, lengthPx * 0.42);
    ctx.closePath();
    ctx.fill();
  }

  const wheelY = lengthPx * 0.23;
  for (const side of [-1, 1]) {
    const wheelX = side * widthPx * 0.43;
    ctx.fillStyle = "#101317";
    ctx.beginPath();
    ctx.ellipse(wheelX, wheelY, widthPx * 0.19, lengthPx * 0.17, side * 0.08, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#d6d7ce";
    ctx.beginPath();
    ctx.ellipse(wheelX, wheelY, widthPx * 0.13, lengthPx * 0.125, side * 0.08, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#505960";
    ctx.beginPath();
    ctx.ellipse(wheelX, wheelY, widthPx * 0.085, lengthPx * 0.082, side * 0.08, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = "#333b42";
  ctx.fillRect(-widthPx * 0.46, wheelY - lengthPx * 0.035, widthPx * 0.92, lengthPx * 0.07);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-widthPx * 0.29, lengthPx * 0.37);
  ctx.lineTo(-widthPx * 0.32, lengthPx * 0.1);
  ctx.lineTo(-widthPx * 0.28, -lengthPx * 0.22);
  ctx.lineTo(-widthPx * 0.2, -lengthPx * 0.43);
  ctx.lineTo(widthPx * 0.2, -lengthPx * 0.43);
  ctx.lineTo(widthPx * 0.28, -lengthPx * 0.22);
  ctx.lineTo(widthPx * 0.32, lengthPx * 0.1);
  ctx.lineTo(widthPx * 0.29, lengthPx * 0.37);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = player ? "#ff8b38" : "#f2d66d";
  ctx.beginPath();
  ctx.moveTo(-widthPx * 0.23, lengthPx * 0.32);
  ctx.lineTo(-widthPx * 0.24, lengthPx * 0.08);
  ctx.lineTo(widthPx * 0.24, lengthPx * 0.08);
  ctx.lineTo(widthPx * 0.23, lengthPx * 0.32);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = player ? "#ff8b38" : "#e9c85d";
  ctx.beginPath();
  ctx.moveTo(-widthPx * 0.2, -lengthPx * 0.36);
  ctx.lineTo(widthPx * 0.2, -lengthPx * 0.36);
  ctx.lineTo(widthPx * 0.27, -lengthPx * 0.12);
  ctx.lineTo(-widthPx * 0.27, -lengthPx * 0.12);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#202c38";
  ctx.beginPath();
  ctx.ellipse(0, lengthPx * 0.01, widthPx * 0.22, lengthPx * 0.2, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#ffd866";
  ctx.beginPath();
  const helmetY = -lengthPx * 0.07;
  const helmetWidth = widthPx * 0.18;
  const helmetHeight = lengthPx * 0.15;
  ctx.ellipse(0, helmetY, helmetWidth, helmetHeight, 0, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, helmetY, helmetWidth, helmetHeight, 0, 0, TAU);
  ctx.clip();
  ctx.fillStyle = "#202c38";
  ctx.fillRect(-helmetWidth, helmetY - lengthPx * 0.025, helmetWidth * 2, lengthPx * 0.05);
  ctx.restore();

  {
    const badge = widthPx * 0.2;
    ctx.fillStyle = "#fff4d2";
    ctx.beginPath();
    ctx.arc(0, lengthPx * 0.22, badge, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, badge * 0.18);
    ctx.stroke();
    ctx.fillStyle = "#20242a";
    ctx.font = `900 ${Math.max(7, badge * 1.15)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(options.number || 7), 0, lengthPx * 0.22);
  }

  ctx.strokeStyle = "#252b32";
  ctx.lineWidth = Math.max(3, unit * 5);
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * widthPx * 0.17, lengthPx * 0.3);
    ctx.lineTo(side * widthPx * 0.17, lengthPx * 0.45);
    ctx.stroke();
  }
  ctx.fillStyle = "#252b32";
  ctx.fillRect(-widthPx * 0.43, lengthPx * 0.42, widthPx * 0.86, lengthPx * 0.095);
  ctx.fillStyle = color;
  ctx.fillRect(-widthPx * 0.39, lengthPx * 0.435, widthPx * 0.78, lengthPx * 0.055);

  ctx.fillStyle = "#fff1c4";
  ctx.fillRect(-widthPx * 0.16, -lengthPx * 0.39, widthPx * 0.12, lengthPx * 0.045);
  ctx.fillRect(widthPx * 0.04, -lengthPx * 0.39, widthPx * 0.12, lengthPx * 0.045);

  if (drifting) {
    const puffSize = clamp(unit * 13, 3, 22);
    const puffAlpha = player ? 0.76 : 0.38;
    ctx.fillStyle = `rgba(224,233,238,${puffAlpha})`;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i += 1) {
        const spread = widthPx * (0.44 + i * 0.035);
        const y = lengthPx * (0.37 + i * 0.1);
        const radius = puffSize * (0.62 + i * 0.18);
        ctx.beginPath();
        ctx.arc(side * spread, y, radius, 0, TAU);
        ctx.arc(side * (spread + radius * 0.32), y + radius * 0.48, radius * 0.78, 0, TAU);
        ctx.fill();
      }
    }
  }
  ctx.restore();
  return { x: p.x, y: p.y, depth: p.depth, scale: unit };
}

function drawBoostStreaks(ctx, width, height, time, speed) {
  const intensity = clamp((speed - 250) / 270, 0, 1);
  if (intensity <= 0) return;
  ctx.save();
  ctx.globalAlpha = 0.12 + intensity * 0.34;
  ctx.lineWidth = 1.5 + intensity * 2;
  for (let i = 0; i < 18; i += 1) {
    const lane = Math.sin(i * 31.7 + time * 8.5) * width * 0.48;
    const y = height * (0.36 + ((i * 17) % 54) / 100);
    const length = 22 + ((i * 29) % 80) * intensity;
    ctx.strokeStyle = i % 3 ? "#fff2a1" : "#ff7346";
    ctx.beginPath();
    ctx.moveTo(width * 0.5 + lane, y);
    ctx.lineTo(width * 0.5 + lane * 1.08, y + length);
    ctx.stroke();
  }
  ctx.restore();
}

function drawVignette(ctx, width, height) {
  const gradient = ctx.createRadialGradient(
    width * 0.5, height * 0.48, height * 0.18,
    width * 0.5, height * 0.5, Math.max(width, height) * 0.73,
  );
  gradient.addColorStop(0, "rgba(7,13,22,0)");
  gradient.addColorStop(0.7, "rgba(7,13,22,0.08)");
  gradient.addColorStop(1, "rgba(5,9,16,0.63)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function getItems(world, track, camera) {
  const provided = world.items || world.itemBoxes || [];
  if (provided.length) return provided;
  if (!track || !(track.totalLength > 0)) return [];

  const items = [];
  for (let distance = 460; distance <= 1720; distance += 420) {
    const progress = camera.progress + distance;
    const frame = track.frameAt(progress);
    for (const side of [-1, 0, 1]) {
      const offset = side * frame.halfWidth * 0.44;
      items.push({
        ...trackPoint(track, progress, offset),
        phase: distance * 0.01 + side,
      });
    }
  }
  return items;
}

function render(ctx, width, height, world = {}) {
  if (!ctx || width <= 0 || height <= 0) return;
  const track = world.track;
  const kart = world.kart || world.player;
  const time = finite(world.elapsed ?? world.time);
  const camera = world.camera || (world.camera = createCamera());
  if (track && kart) updateCamera(camera, track, kart, world.dt || 1 / 60);

  drawBackdrop(ctx, width, height, time);
  if (!track || !kart || typeof track.frameAt !== "function") {
    drawVignette(ctx, width, height);
    return;
  }

  drawRoad(ctx, camera, track, width, height);
  const items = getItems(world, track, camera);
  for (const item of items) drawItemBox(ctx, camera, width, height, item, time);

  const rivals = Array.isArray(world.rivals) ? world.rivals : [];
  const visibleRivals = rivals
    .map((rival) => ({ rival, depth: project(camera, width, height, rival.x, rival.y).depth }))
    .filter(({ depth }) => depth > 25 && depth < VIEW_DISTANCE)
    .sort((a, b) => b.depth - a.depth);
  for (let i = 0; i < visibleRivals.length; i += 1) {
    const rival = visibleRivals[i].rival;
    const color = rival.color || ["#45d6cb", "#f0ca42", "#cf5be5", "#e7e8e4"][i % 4];
    const number = finite(rival.id, i) + 1;
    drawKart(ctx, camera, width, height, rival, {
      color,
      number: number >= 7 ? number + 1 : number,
      time,
    });
  }

  const speed = Math.hypot(finite(kart.vx), finite(kart.vy));
  const state = world.state || {};
  const boosting = Boolean(world.boosting || world.boostSpent || state.boosting);
  drawBoostStreaks(ctx, width, height, time, boosting ? Math.max(speed, 500) : speed);
  drawKart(ctx, camera, width, height, kart, {
    player: true,
    number: world.number || 7,
    boosting,
    time,
  });
  drawVignette(ctx, width, height);
}

export { createCamera, updateCamera, project, render };
