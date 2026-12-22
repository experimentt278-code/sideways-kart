// SIDEWAYS - the circuit.
//
// The track is a closed centre line built from the control points in config.js, smoothed into a
// racing ribbon. Everything else works in "progress" terms: a kart's progress is a distance along
// the line, and its lateral offset is how far left or right of the centre it sits. That keeps
// collision, lap counting, the rival line and the minimap all reading from one source of truth.

import { TRACK } from './config.js';

const SAMPLES = 720; // points around the closed loop; ~4 units apart on a 3 km circuit

/** Catmull-Rom through the control points, closed, sampled evenly enough for the maths below. */
function smoothLoop(points, samples) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < samples; i++) {
    const t = (i / samples) * n;
    const i0 = Math.floor(t) % n;
    const i1 = (i0 + 1) % n;
    const i2 = (i0 + 2) % n;
    const i3 = (i0 + 3) % n;
    const f = t - Math.floor(t);
    const p0 = points[(i0 - 1 + n) % n];
    const p1 = points[i0];
    const p2 = points[i1];
    const p3 = points[i2];
    out.push([
      catmull(p0[0], p1[0], p2[0], p3[0], f),
      catmull(p0[1], p1[1], p2[1], p3[1], f),
    ]);
  }
  return out;
}

function catmull(a, b, c, d, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
}

export function createTrack() {
  const line = smoothLoop(TRACK.points, SAMPLES);
  const n = line.length;

  // Arc length at each sample, and the total, so progress is in world units.
  const lengthAt = [0];
  for (let i = 1; i <= n; i++) {
    const a = line[i - 1];
    const b = line[i % n];
    lengthAt.push(lengthAt[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = lengthAt[n];

  // Width narrows a little through the tight corners, which is what makes a line matter.
  const widthAt = new Array(n);
  for (let i = 0; i < n; i++) {
    const curvature = Math.abs(curvatureAt(line, i));
    const tight = Math.min(1, curvature * 520);
    widthAt[i] = TRACK.width * (1 - 0.18 * tight);
  }

  function indexAtProgress(progress) {
    const p = ((progress % total) + total) % total;
    let lo = 0;
    let hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (lengthAt[mid] <= p) lo = mid + 1;
      else hi = mid;
    }
    return Math.max(0, Math.min(n - 1, lo - 1));
  }

  /** Centre point, tangent and normal at a distance along the lap. */
  function frameAt(progress) {
    const i = indexAtProgress(progress);
    const segStart = lengthAt[i];
    const segLen = Math.max(1e-6, lengthAt[i + 1] - segStart);
    const f = Math.max(0, Math.min(1, (progress - segStart) / segLen));
    const a = line[i];
    const b = line[(i + 1) % n];
    const x = a[0] + (b[0] - a[0]) * f;
    const y = a[1] + (b[1] - a[1]) * f;
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    return {
      x,
      y,
      tx,
      ty,
      nx: -ty,
      ny: tx,
      halfWidth: (widthAt[i] + widthAt[(i + 1) % n]) / 2 / 2,
    };
  }

  /** World position of a kart at a progress and a lateral offset (-1 left edge, +1 right edge). */
  function toWorld(progress, offset) {
    const f = frameAt(progress);
    return {
      x: f.x + f.nx * offset * f.halfWidth,
      y: f.y + f.ny * offset * f.halfWidth,
      frame: f,
    };
  }

  /** The nearest progress and offset for a world point: used for off-track checks and for rivals. */
  function project(x, y) {
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < n; i += 2) {
      const dx = line[i][0] - x;
      const dy = line[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    const f = frameAt(lengthAt[best]);
    const dx = x - f.x;
    const dy = y - f.y;
    const lateral = dx * f.nx + dy * f.ny;
    return {
      progress: lengthAt[best] + dx * f.tx + dy * f.ty,
      offset: f.halfWidth > 0 ? lateral / f.halfWidth : 0,
      halfWidth: f.halfWidth,
    };
  }

  function isOnTrack(x, y) {
    return Math.abs(project(x, y).offset) <= 1.02;
  }

  return {
    line,
    samples: n,
    totalLength: total,
    widthAt,
    frameAt,
    toWorld,
    project,
    isOnTrack,
    indexAtProgress,
    lengthAt,
    startProgress: total * TRACK.startLineAt,
  };
}

function curvatureAt(line, i) {
  const n = line.length;
  const a = line[(i - 3 + n) % n];
  const b = line[i];
  const c = line[(i + 3) % n];
  const ab = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const bc = Math.hypot(c[0] - b[0], c[1] - b[1]);
  const ca = Math.hypot(a[0] - c[0], a[1] - c[1]);
  const s = (ab + bc + ca) / 2;
  const areaSq = s * (s - ab) * (s - bc) * (s - ca);
  if (areaSq <= 0) return 0;
  const area = Math.sqrt(areaSq);
  return (4 * area) / Math.max(1e-6, ab * bc * ca);
}
