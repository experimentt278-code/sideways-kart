import { PALETTE, RACE, TRACK } from "./config.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function roundedRect(ctx, x, y, width, height, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

function drawHeldItem(ctx, x, y, size, type) {
  ctx.save();
  ctx.shadowColor = "#ff2be0";
  ctx.shadowBlur = 10;
  roundedRect(ctx, x, y, size, size, 6, "#e92bc2");
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#fff16a";
  ctx.beginPath();
  if (type === "boost") {
    ctx.moveTo(x + size * 0.58, y + size * 0.12);
    ctx.lineTo(x + size * 0.3, y + size * 0.55);
    ctx.lineTo(x + size * 0.49, y + size * 0.55);
    ctx.lineTo(x + size * 0.39, y + size * 0.88);
    ctx.lineTo(x + size * 0.74, y + size * 0.43);
    ctx.lineTo(x + size * 0.55, y + size * 0.43);
  } else {
    ctx.arc(x + size * 0.5, y + size * 0.5, size * 0.28, 0, Math.PI * 2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function text(ctx, value, x, y, size, color = "#fff", weight = 800, align = "left") {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(String(value), x, y);
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--.---";
  const minutes = Math.floor(seconds / 60);
  const remainder = (seconds - minutes * 60).toFixed(3).padStart(6, "0");
  return `${String(minutes).padStart(2, "0")}:${remainder}`;
}

function drawMinimap(ctx, width, scale, world) {
  const panelWidth = 162 * scale;
  const panelHeight = 112 * scale;
  const x = width - panelWidth - 14 * scale;
  const y = 14 * scale;
  roundedRect(ctx, x, y, panelWidth, panelHeight, 10 * scale, "rgba(8,16,27,0.82)");

  const track = world.track || {};
  const points = track.line || track.centreLine || TRACK.centreLine || [];
  if (!Array.isArray(points) || points.length < 2) return;
  const valid = points.filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
  if (valid.length < 2) return;
  const bounds = valid.reduce(
    (result, point) => ({
      minX: Math.min(result.minX, point.x),
      maxX: Math.max(result.maxX, point.x),
      minY: Math.min(result.minY, point.y),
      maxY: Math.max(result.maxY, point.y),
    }),
    { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity },
  );
  const inset = 13 * scale;
  const mapWidth = panelWidth - inset * 2;
  const mapHeight = panelHeight - inset * 2;
  const spanX = Math.max(bounds.maxX - bounds.minX, 1);
  const spanY = Math.max(bounds.maxY - bounds.minY, 1);
  const fit = Math.min(mapWidth / spanX, mapHeight / spanY);
  const offsetX = x + (panelWidth - spanX * fit) * 0.5;
  const offsetY = y + (panelHeight - spanY * fit) * 0.5;
  const mapPoint = (point) => ({
    x: offsetX + (point.x - bounds.minX) * fit,
    y: offsetY + (point.y - bounds.minY) * fit,
  });

  ctx.strokeStyle = "#d8dfe3";
  ctx.lineWidth = 5 * scale;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  valid.forEach((point, index) => {
    const mapped = mapPoint(point);
    if (index === 0) ctx.moveTo(mapped.x, mapped.y);
    else ctx.lineTo(mapped.x, mapped.y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = "#34434b";
  ctx.lineWidth = 2.2 * scale;
  ctx.stroke();

  const rivals = Array.isArray(world.rivals) ? world.rivals : [];
  for (const rival of rivals) {
    if (!Number.isFinite(rival.x) || !Number.isFinite(rival.y)) continue;
    const point = mapPoint(rival);
    ctx.fillStyle = "#fff1bd";
    ctx.beginPath();
    ctx.arc(point.x, point.y, 3.2 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  const kart = world.kart || world.player;
  if (kart && Number.isFinite(kart.x) && Number.isFinite(kart.y)) {
    const point = mapPoint(kart);
    ctx.fillStyle = PALETTE.kart || "#f04432";
    ctx.beginPath();
    ctx.arc(point.x, point.y, 4.3 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.4 * scale;
    ctx.stroke();
  }
}

function drawRaceHud(ctx, width, height, scale, world) {
  const state = world.state || {};
  const kart = world.kart || world.player || {};
  const lap = Number.isFinite(state.lap) ? state.lap : 1;
  const totalLaps = Number.isFinite(state.totalLaps) ? state.totalLaps : (RACE.laps || 3);
  const position = Number.isFinite(state.position) ? state.position : 8;
  const pad = 14 * scale;

  roundedRect(ctx, pad, pad, 135 * scale, 65 * scale, 10 * scale, "rgba(8,16,27,0.84)");
  text(ctx, `LAP ${lap}/${totalLaps}`, pad + 12 * scale, pad + 22 * scale, 17 * scale, "#fff", 900);
  text(ctx, `POS ${position}/8`, pad + 12 * scale, pad + 47 * scale, 16 * scale, "#ffd928", 900);

  const heldItem = world.heldItem ?? world.item ?? state.heldItem ?? state.item;
  const itemName = typeof heldItem === "string"
    ? heldItem
    : heldItem?.name || heldItem?.label || heldItem?.type || "EMPTY";
  const itemWidth = 142 * scale;
  const itemX = (width - itemWidth) * 0.5;
  roundedRect(ctx, itemX, pad, itemWidth, 40 * scale, 9 * scale, "rgba(8,16,27,0.84)");
  text(ctx, "ITEM", itemX + 10 * scale, pad + 20 * scale, 11 * scale, "#b8c5cd", 900);
  if (heldItem && itemName.toUpperCase() !== "EMPTY") {
    drawHeldItem(
      ctx,
      itemX + itemWidth - 36 * scale,
      pad + 5 * scale,
      30 * scale,
      heldItem?.type,
    );
  } else {
    text(ctx, "EMPTY", itemX + itemWidth - 10 * scale, pad + 20 * scale, 13 * scale, "#ff6de1", 900, "right");
  }

  drawMinimap(ctx, width, scale, world);

  const speed = Math.round(Math.hypot(kart.vx || 0, kart.vy || 0));
  const speedX = width - 76 * scale;
  const speedY = height - 70 * scale;
  ctx.fillStyle = "rgba(8,16,27,0.88)";
  ctx.beginPath();
  ctx.arc(speedX, speedY, 53 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffd928";
  ctx.lineWidth = 4 * scale;
  ctx.beginPath();
  ctx.arc(speedX, speedY, 46 * scale, -Math.PI * 0.78, Math.PI * 0.28);
  ctx.stroke();
  text(ctx, speed, speedX, speedY - 5 * scale, 27 * scale, "#fff", 900, "center");
  text(ctx, "KM/H", speedX, speedY + 22 * scale, 11 * scale, "#ffd928", 900, "center");

  const boost = clamp(Number.isFinite(state.boost) ? state.boost : 0, 0, 1);
  const barX = pad;
  const barY = height - 39 * scale;
  const barWidth = 180 * scale;
  roundedRect(ctx, barX, barY, barWidth, 22 * scale, 7 * scale, "rgba(8,16,27,0.88)");
  roundedRect(ctx, barX + 3 * scale, barY + 3 * scale, (barWidth - 6 * scale) * boost, 16 * scale, 5 * scale, "#ffd928");
  text(ctx, "BOOST", barX + 8 * scale, barY - 12 * scale, 12 * scale, "#fff", 900);

  const sliding = Boolean(kart.sliding);
  if (sliding && Math.floor((world.elapsed || state.elapsed || 0) * 7) % 2 === 0) {
    roundedRect(ctx, barX + 193 * scale, barY - 2 * scale, 82 * scale, 26 * scale, 7 * scale, "#e94831");
    text(ctx, "DRIFT!", barX + 234 * scale, barY + 11 * scale, 13 * scale, "#fff", 1000, "center");
  }

  const message = state.message || world.message;
  if (message) {
    roundedRect(ctx, width * 0.35, height - 35 * scale, width * 0.3, 25 * scale, 7 * scale, "rgba(8,16,27,0.78)");
    text(ctx, message, width * 0.5, height - 22.5 * scale, 13 * scale, "#fff", 800, "center");
  }
}

function drawOverlay(ctx, width, height, scale, world, finished) {
  ctx.fillStyle = "rgba(7,13,22,0.78)";
  ctx.fillRect(0, 0, width, height);
  const panelWidth = Math.min(width - 36 * scale, 490 * scale);
  const panelHeight = finished ? 264 * scale : 236 * scale;
  const x = (width - panelWidth) * 0.5;
  const y = (height - panelHeight) * 0.5;
  roundedRect(ctx, x, y, panelWidth, panelHeight, 16 * scale, "rgba(9,20,32,0.96)");
  ctx.strokeStyle = "#ffd928";
  ctx.lineWidth = 3 * scale;
  ctx.strokeRect(x + 2 * scale, y + 2 * scale, panelWidth - 4 * scale, panelHeight - 4 * scale);

  const state = world.state || {};
  if (!finished) {
    text(ctx, "SIDEWAYS", width * 0.5, y + 54 * scale, 43 * scale, "#ffd928", 1000, "center");
    text(ctx, "ONE KART. THREE LAPS. DRIFT TO BOOST.", width * 0.5, y + 105 * scale, 15 * scale, "#fff", 900, "center");
    text(ctx, "ARROWS / WASD  DRIVE", width * 0.5, y + 145 * scale, 14 * scale, "#dce6eb", 800, "center");
    text(ctx, "SPACE  DRIFT     SHIFT  USE ITEM", width * 0.5, y + 173 * scale, 14 * scale, "#dce6eb", 800, "center");
    text(ctx, "PRESS ENTER TO RACE", width * 0.5, y + 210 * scale, 16 * scale, "#ff6de1", 900, "center");
    return;
  }

  const place = Number.isFinite(state.position) ? state.position : 8;
  text(ctx, "FINISH!", width * 0.5, y + 42 * scale, 34 * scale, "#ffd928", 1000, "center");
  text(ctx, `PLACE  ${place} / 8`, width * 0.5, y + 89 * scale, 21 * scale, "#fff", 900, "center");
  text(ctx, `TOTAL  ${formatTime(state.elapsed)}`, width * 0.5, y + 129 * scale, 15 * scale, "#dce6eb", 800, "center");
  text(ctx, `BEST LAP  ${formatTime(state.bestLap)}`, width * 0.5, y + 159 * scale, 15 * scale, "#dce6eb", 800, "center");
  text(ctx, "PRESS R TO RACE AGAIN", width * 0.5, y + 211 * scale, 16 * scale, "#ff6de1", 900, "center");
}

export function renderHud(ctx, width, height, world = {}) {
  if (!ctx || width <= 0 || height <= 0) return;
  const scale = clamp(width / 768, 0.75, 1.25);
  const phase = world.state?.phase;
  if (phase === "title") {
    drawOverlay(ctx, width, height, scale, world, false);
    return;
  }
  drawRaceHud(ctx, width, height, scale, world);
  if (phase === "finished") drawOverlay(ctx, width, height, scale, world, true);
}
