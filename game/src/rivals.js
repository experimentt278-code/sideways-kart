function modulo(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function createRivals(track, count = 7) {
  if (!track || !Number.isFinite(track.totalLength) || track.totalLength <= 0) {
    throw new Error("A track with a positive totalLength is required");
  }
  if (!Number.isInteger(count) || count < 0) {
    throw new Error("Rival count must be a non-negative integer");
  }

  const halfWidth = typeof track.widthAt === "function"
    ? track.widthAt(track.startProgress || 0)
    : 400;

  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / 2);
    const side = index % 2 === 0 ? -1 : 1;
    const distance = -150 - row * 125;
    const lane = side * halfWidth * 0.18;
    const world = track.toWorld(
      (track.startProgress || 0) + modulo(distance, track.totalLength),
      lane,
    );
    return {
      id: index,
      distance,
      pace: 235 + ((index * 37) % 70),
      lane,
      x: world.x,
      y: world.y,
    };
  });
}

function rivalDistance(rival, track) {
  return modulo(rival.distance, track.totalLength);
}

function updateRivals(rivals, track, dt, playerDistance, elapsed) {
  const totalLength = track.totalLength;
  const startProgress = track.startProgress || 0;
  const canAdvance = Number.isFinite(dt) && dt > 0;
  const clock = Number.isFinite(elapsed) ? elapsed : 0;

  for (const rival of rivals) {
    const distance = rivalDistance(rival, track);
    const progress = startProgress + distance;
    const before = track.frameAt(progress - 120);
    const after = track.frameAt(progress + 120);
    const turn = Math.atan2(
      before.tx * after.ty - before.ty * after.tx,
      before.tx * after.tx + before.ty * after.ty,
    );
    const curvature = Math.abs(turn) / 240;
    const tightness = clamp(curvature * 65, 0, 0.42);
    const paceVariation = 1 + Math.sin(clock * 0.8 + rival.id) * 0.025;
    const speed = rival.pace * paceVariation * (1 - tightness);

    if (canAdvance) rival.distance += speed * dt;

    const currentProgress = startProgress + rivalDistance(rival, track);
    const wideDrift = -Math.sign(turn) * Math.min(
      (typeof track.widthAt === "function" ? track.widthAt(currentProgress) : 400) * 0.22,
      curvature * 18000,
    );
    const world = track.toWorld(currentProgress, rival.lane + wideDrift);
    rival.x = world.x;
    rival.y = world.y;
    rival.speed = speed;
  }

  const player = modulo(Number.isFinite(playerDistance) ? playerDistance : 0, totalLength);
  let ahead = 0;
  for (const rival of rivals) {
    const gap = modulo(rivalDistance(rival, track) - player, totalLength);
    if (gap > 0 && gap < totalLength / 2) ahead += 1;
  }
  return ahead + 1;
}

module.exports = { createRivals, updateRivals, rivalDistance };
