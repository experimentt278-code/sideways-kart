// The circuit is represented by one sampled centre line. Race positions are distances along it;
// lateral offsets are measured against the local frame, so rendering and race logic agree.

import { TRACK } from './config.js';

const SAMPLE_COUNT = 720;

function catmullRom(a, b, c, d, t) {
  const tSquared = t * t;
  const tCubed = tSquared * t;
  return 0.5 * (
    2 * b +
    (-a + c) * t +
    (2 * a - 5 * b + 4 * c - d) * tSquared +
    (-a + 3 * b - 3 * c + d) * tCubed
  );
}

function sampleClosedSpline(points, count) {
  const result = [];
  const pointCount = points.length;

  for (let sample = 0; sample < count; sample++) {
    const alongControls = (sample / count) * pointCount;
    const segment = Math.floor(alongControls);
    const fraction = alongControls - segment;
    const current = segment % pointCount;
    const before = (current - 1 + pointCount) % pointCount;
    const after = (current + 1) % pointCount;
    const afterNext = (current + 2) % pointCount;
    const p0 = points[before];
    const p1 = points[current];
    const p2 = points[after];
    const p3 = points[afterNext];

    result.push([
      catmullRom(p0[0], p1[0], p2[0], p3[0], fraction),
      catmullRom(p0[1], p1[1], p2[1], p3[1], fraction),
    ]);
  }

  return result;
}

function curvatureAt(line, index) {
  const count = line.length;
  const a = line[(index - 3 + count) % count];
  const b = line[index];
  const c = line[(index + 3) % count];
  const ab = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const bc = Math.hypot(c[0] - b[0], c[1] - b[1]);
  const ca = Math.hypot(a[0] - c[0], a[1] - c[1]);
  const semiperimeter = (ab + bc + ca) / 2;
  const areaSquared = semiperimeter *
    (semiperimeter - ab) *
    (semiperimeter - bc) *
    (semiperimeter - ca);

  if (areaSquared <= 0) return 0;
  const area = Math.sqrt(areaSquared);
  return (4 * area) / Math.max(1e-6, ab * bc * ca);
}

export function createTrack() {
  const line = sampleClosedSpline(TRACK.points, SAMPLE_COUNT);
  const count = line.length;
  const lengthAt = [0];

  for (let i = 1; i <= count; i++) {
    const from = line[i - 1];
    const to = line[i % count];
    lengthAt.push(
      lengthAt[i - 1] + Math.hypot(to[0] - from[0], to[1] - from[1]),
    );
  }
  const totalLength = lengthAt[count];

  const widthAt = Array.from({ length: count }, (_, i) => {
    const cornering = Math.min(1, Math.abs(curvatureAt(line, i)) * 520);
    return TRACK.width * (1 - 0.18 * cornering);
  });

  function indexAtProgress(progress) {
    const wrapped = ((progress % totalLength) + totalLength) % totalLength;
    let low = 0;
    let high = count;

    while (low < high) {
      const middle = (low + high) >> 1;
      if (lengthAt[middle] <= wrapped) low = middle + 1;
      else high = middle;
    }

    return Math.max(0, Math.min(count - 1, low - 1));
  }

  function frameAt(progress) {
    const index = indexAtProgress(progress);
    const segmentStart = lengthAt[index];
    const segmentLength = Math.max(1e-6, lengthAt[index + 1] - segmentStart);
    const fraction = Math.max(0, Math.min(1, (progress - segmentStart) / segmentLength));
    const from = line[index];
    const to = line[(index + 1) % count];
    const x = from[0] + (to[0] - from[0]) * fraction;
    const y = from[1] + (to[1] - from[1]) * fraction;
    let tx = to[0] - from[0];
    let ty = to[1] - from[1];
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
      halfWidth: (widthAt[index] + widthAt[(index + 1) % count]) / 2 / 2,
    };
  }

  function toWorld(progress, offset) {
    const frame = frameAt(progress);
    return {
      x: frame.x + frame.nx * offset * frame.halfWidth,
      y: frame.y + frame.ny * offset * frame.halfWidth,
      frame,
    };
  }

  function project(x, y) {
    let nearestIndex = 0;
    let nearestDistanceSquared = Infinity;

    for (let i = 0; i < count; i += 2) {
      const dx = line[i][0] - x;
      const dy = line[i][1] - y;
      const distanceSquared = dx * dx + dy * dy;
      if (distanceSquared < nearestDistanceSquared) {
        nearestDistanceSquared = distanceSquared;
        nearestIndex = i;
      }
    }

    const frame = frameAt(lengthAt[nearestIndex]);
    const dx = x - frame.x;
    const dy = y - frame.y;
    const lateralDistance = dx * frame.nx + dy * frame.ny;

    return {
      progress: lengthAt[nearestIndex] + dx * frame.tx + dy * frame.ty,
      offset: frame.halfWidth > 0 ? lateralDistance / frame.halfWidth : 0,
      halfWidth: frame.halfWidth,
    };
  }

  function isOnTrack(x, y) {
    return Math.abs(project(x, y).offset) <= 1.02;
  }

  return {
    line,
    samples: count,
    totalLength,
    widthAt,
    frameAt,
    toWorld,
    project,
    isOnTrack,
    indexAtProgress,
    lengthAt,
    startProgress: totalLength * TRACK.startLineAt,
  };
}
