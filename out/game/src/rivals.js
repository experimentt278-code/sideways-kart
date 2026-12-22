// Rivals follow the circuit rather than a full vehicle simulation. Their pace and small
// lateral movements are enough to make passing and race order matter.

import { TUNING } from './config.js';

export function createRivals(track, count) {
  const field = [];

  for (let index = 0; index < count; index++) {
    const row = Math.floor(index / 2) + 1;
    const lane = index % 2 === 0 ? -0.34 : 0.34;
    const gridProgress = track.startProgress - row * 62 - (index % 2) * 18;

    field.push({
      index,
      progress: ((gridProgress % track.totalLength) + track.totalLength) % track.totalLength,
      offset: lane,
      lane,
      speed: 0,
      pace: TUNING.rivalSpeedSpread + (index % 5) * 0.035,
      lap: 1,
      x: 0,
      y: 0,
      heading: 0,
    });
  }

  return field;
}

export function updateRivals(rivals, track, dt, playerDistance, elapsed) {
  for (const rival of rivals) {
    const frame = track.frameAt(rival.progress);
    const lookAhead = track.frameAt(rival.progress + 140);
    const turnAngle = Math.abs(Math.atan2(
      frame.tx * lookAhead.ty - frame.ty * lookAhead.tx,
      frame.tx * lookAhead.tx + frame.ty * lookAhead.ty,
    ));
    const cornerPace = 1 - Math.min(0.42, turnAngle * 0.9);
    const desiredSpeed = TUNING.topSpeed * rival.pace * cornerPace;
    rival.speed += (desiredSpeed - rival.speed) * Math.min(1, dt * 2.2);

    const cornerDrift = Math.sin(
      (rival.progress / track.totalLength) * Math.PI * 2 + rival.index,
    ) * 0.22;
    const desiredOffset = Math.max(-0.72, Math.min(0.72, rival.lane + cornerDrift));
    rival.offset += (desiredOffset - rival.offset) * Math.min(1, dt * 1.4);

    rival.progress += rival.speed * dt;
    if (rival.progress >= track.totalLength) {
      rival.progress -= track.totalLength;
      rival.lap += 1;
    }

    const position = track.toWorld(rival.progress, rival.offset);
    rival.x = position.x;
    rival.y = position.y;
    rival.heading = Math.atan2(position.frame.ty, position.frame.tx);
  }

  const distances = rivals.map((rival) => rivalDistance(rival, track));
  const rivalsInFront = distances.filter((distance) => distance > playerDistance).length;
  return rivalsInFront + 1;
}

export function rivalDistance(rival, track) {
  return (rival.lap - 1) * track.totalLength + rival.progress;
}
