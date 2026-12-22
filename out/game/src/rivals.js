// SIDEWAYS - the seven rivals.
//
// Each rival is a point on the racing line with a speed and a preferred offset. They are not
// simulated karts: they hold a line, drift wide in corners and slow for the tight ones, which is
// enough for positions and overtakes to be real without pretending to be physics.

import { TUNING, TRACK } from './config.js';

export function createRivals(track, count) {
  const rivals = [];
  for (let i = 0; i < count; i++) {
    // Grid slots behind the start line, staggered left and right.
    const row = Math.floor(i / 2) + 1;
    const side = i % 2 === 0 ? -0.34 : 0.34;
    const progress = track.startProgress - row * 62 - (i % 2) * 18;
    rivals.push({
      index: i,
      progress: ((progress % track.totalLength) + track.totalLength) % track.totalLength,
      offset: side,
      lane: side,
      speed: 0,
      pace: TUNING.rivalSpeedSpread + (i % 5) * 0.035,
      lap: 1,
      x: 0,
      y: 0,
      heading: 0,
    });
  }
  return rivals;
}

export function updateRivals(rivals, track, dt, playerDistance, elapsed) {
  for (const r of rivals) {
    const f = track.frameAt(r.progress);
    // Slow into the corners: the tighter the turn ahead, the more they lift.
    const ahead = track.frameAt(r.progress + 140);
    const bend = Math.abs(Math.atan2(f.tx * ahead.ty - f.ty * ahead.tx, f.tx * ahead.tx + f.ty * ahead.ty));
    const cornerScale = 1 - Math.min(0.42, bend * 0.9);
    const target = TUNING.topSpeed * r.pace * cornerScale;
    r.speed += (target - r.speed) * Math.min(1, dt * 2.2);

    // Drift wide on the exit of a bend, back to the lane on the straight.
    const wide = Math.sin((r.progress / track.totalLength) * Math.PI * 2 + r.index) * 0.22;
    const wanted = Math.max(-0.72, Math.min(0.72, r.lane + wide));
    r.offset += (wanted - r.offset) * Math.min(1, dt * 1.4);

    r.progress += r.speed * dt;
    if (r.progress >= track.totalLength) {
      r.progress -= track.totalLength;
      r.lap += 1;
    }

    const w = track.toWorld(r.progress, r.offset);
    r.x = w.x;
    r.y = w.y;
    r.heading = Math.atan2(w.frame.ty, w.frame.tx);
  }

  // Positions: the player's distance against each rival's, counted from the same start line.
  const rivalDistances = rivals.map((r) => (r.lap - 1) * track.totalLength + r.progress);
  const ahead = rivalDistances.filter((d) => d > playerDistance).length;
  return ahead + 1;
}

export function rivalDistance(rival, track) {
  return (rival.lap - 1) * track.totalLength + rival.progress;
}
