const { TRACK } = require("./config");

const SAMPLES_PER_SEGMENT = 72;

function modulo(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (
      2 * p1.x +
      (-p0.x + p2.x) * t +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3
    ),
    y: 0.5 * (
      2 * p1.y +
      (-p0.y + p2.y) * t +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3
    ),
    tx: 0.5 * (
      -p0.x + p2.x +
      2 * (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t +
      3 * (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t2
    ),
    ty: 0.5 * (
      -p0.y + p2.y +
      2 * (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t +
      3 * (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t2
    ),
  };
}

function createTrack() {
  const points = TRACK.points || TRACK.centreLine;
  if (!Array.isArray(points) || points.length < 3) {
    throw new Error("TRACK must define at least three centre-line points");
  }

  const samples = [];
  for (let segment = 0; segment < points.length; segment += 1) {
    const p0 = points[modulo(segment - 1, points.length)];
    const p1 = points[segment];
    const p2 = points[(segment + 1) % points.length];
    const p3 = points[(segment + 2) % points.length];
    for (let step = 0; step < SAMPLES_PER_SEGMENT; step += 1) {
      const sample = catmullRom(p0, p1, p2, p3, step / SAMPLES_PER_SEGMENT);
      const tangentLength = Math.hypot(sample.tx, sample.ty) || 1;
      samples.push({
        x: sample.x,
        y: sample.y,
        tx: sample.tx / tangentLength,
        ty: sample.ty / tangentLength,
        length: 0,
      });
    }
  }

  let totalLength = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const current = samples[i];
    const next = samples[(i + 1) % samples.length];
    current.length = totalLength;
    totalLength += Math.hypot(next.x - current.x, next.y - current.y);
  }

  const baseHalfWidth = TRACK.halfWidth ?? TRACK.width / 2;
  for (let i = 0; i < samples.length; i += 1) {
    const previous = samples[modulo(i - 1, samples.length)];
    const current = samples[i];
    const next = samples[(i + 1) % samples.length];
    const beforeDistance = Math.hypot(current.x - previous.x, current.y - previous.y);
    const afterDistance = Math.hypot(next.x - current.x, next.y - current.y);
    const headingChange = Math.atan2(
      current.tx * next.ty - current.ty * next.tx,
      current.tx * next.tx + current.ty * next.ty,
    );
    const curvature = Math.abs(headingChange) / Math.max((beforeDistance + afterDistance) / 2, 1);
    current.halfWidth = baseHalfWidth * clamp(1 - curvature * 18, 0.78, 1);
  }

  function indexAtProgress(progress) {
    const distance = modulo(progress, totalLength);
    let low = 0;
    let high = samples.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (samples[middle].length <= distance) low = middle;
      else high = middle - 1;
    }
    return low;
  }

  function lengthAt(index) {
    const sampleIndex = clamp(Math.floor(index), 0, samples.length - 1);
    return samples[sampleIndex].length;
  }

  function frameAt(progress) {
    const distance = modulo(progress, totalLength);
    const index = indexAtProgress(distance);
    const current = samples[index];
    const nextIndex = (index + 1) % samples.length;
    const next = samples[nextIndex];
    const nextLength = nextIndex === 0 ? totalLength : next.length;
    const segmentLength = nextLength - current.length;
    const amount = segmentLength === 0 ? 0 : (distance - current.length) / segmentLength;
    const x = current.x + (next.x - current.x) * amount;
    const y = current.y + (next.y - current.y) * amount;
    let tx = current.tx + (next.tx - current.tx) * amount;
    let ty = current.ty + (next.ty - current.ty) * amount;
    const tangentLength = Math.hypot(tx, ty) || 1;
    tx /= tangentLength;
    ty /= tangentLength;
    return {
      x,
      y,
      tx,
      ty,
      nx: -ty,
      ny: tx,
      halfWidth: current.halfWidth + (next.halfWidth - current.halfWidth) * amount,
    };
  }

  function widthAt(progress) {
    return frameAt(progress).halfWidth;
  }

  function toWorld(progress, offset) {
    const frame = frameAt(progress);
    return {
      x: frame.x + frame.nx * offset,
      y: frame.y + frame.ny * offset,
      frame,
    };
  }

  function project(x, y) {
    let bestDistanceSquared = Infinity;
    let best = null;
    for (let i = 0; i < samples.length; i += 1) {
      const start = samples[i];
      const nextIndex = (i + 1) % samples.length;
      const end = samples[nextIndex];
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const segmentLengthSquared = dx * dx + dy * dy;
      const amount = segmentLengthSquared === 0
        ? 0
        : clamp(((x - start.x) * dx + (y - start.y) * dy) / segmentLengthSquared, 0, 1);
      const projectedX = start.x + dx * amount;
      const projectedY = start.y + dy * amount;
      const distanceX = x - projectedX;
      const distanceY = y - projectedY;
      const distanceSquared = distanceX * distanceX + distanceY * distanceY;
      if (distanceSquared < bestDistanceSquared) {
        const segmentLength = Math.sqrt(segmentLengthSquared);
        const nextLength = nextIndex === 0 ? totalLength : end.length;
        const progress = start.length + (nextLength - start.length) * amount;
        const frame = frameAt(progress);
        bestDistanceSquared = distanceSquared;
        best = {
          progress,
          offset: distanceX * frame.nx + distanceY * frame.ny,
          halfWidth: frame.halfWidth,
        };
        if (segmentLength === 0) best.progress = start.length;
      }
    }
    return best;
  }

  function isOnTrack(x, y) {
    const projection = project(x, y);
    return Math.abs(projection.offset) <= projection.halfWidth;
  }

  const line = samples.map(({ x, y }) => ({ x, y }));
  return {
    line,
    samples,
    totalLength,
    widthAt,
    frameAt,
    toWorld,
    project,
    isOnTrack,
    indexAtProgress,
    lengthAt,
    startProgress: TRACK.startLineAt || 0,
  };
}

module.exports = { createTrack };
