// SIDEWAYS - the kart: throttle, steering, the slide, and the boost it charges.
//
// The kart keeps a world position and a world velocity. Each frame the velocity is split into the
// part along the nose and the part sideways to it; grip eats the sideways part, and the drift is
// simply the frames where grip is too low to eat it fast enough. Holding a slide charges the boost
// bar, and spending the bar is a straight shove along the nose.

import { TUNING } from './config.js';

export function createKart(track, progress, offset) {
  const start = track.toWorld(progress, offset);
  return {
    x: start.x,
    y: start.y,
    vx: 0,
    vy: 0,
    heading: Math.atan2(start.frame.ty, start.frame.tx),
    steer: 0,
    boost: 0,
    drifting: false,
    slip: 0,
    speed: 0,
    onTrack: true,
    progress: progress % track.totalLength,
    lastProgress: progress % track.totalLength,
    lap: 1,
    offset,
  };
}

export function updateKart(kart, input, track, dt, state) {
  const sin = Math.sin(kart.heading);
  const cos = Math.cos(kart.heading);

  // Split the velocity into along-the-nose and sideways.
  let vLong = kart.vx * cos + kart.vy * sin;
  let vLat = -kart.vx * sin + kart.vy * cos;

  const offTrack = !track.isOnTrack(kart.x, kart.y);
  kart.onTrack = !offTrack;
  const speedFactor = Math.min(1, Math.abs(vLong) / TUNING.topSpeed);
  const topSpeed = (input.boostHeld && kart.boost > 0 ? TUNING.boostSpeed : TUNING.topSpeed) * (offTrack ? TUNING.offTrackSpeedScale : 1);

  // Throttle and brake along the nose.
  if (input.throttle) vLong += TUNING.accel * dt * (offTrack ? 0.6 : 1);
  if (input.brake) {
    if (vLong > 0) vLong -= TUNING.brake * dt;
    else vLong -= TUNING.accel * 0.55 * dt;
  }
  if (!input.throttle && !input.brake) vLong *= 1 - 0.7 * dt;
  vLong = Math.max(-TUNING.reverseSpeed, Math.min(topSpeed, vLong));

  // Grip: high when slow, low when fast, and lowest when the driver is holding a slide.
  const gripBase = TUNING.gripLow + (TUNING.gripHigh - TUNING.gripLow) * (1 - speedFactor);
  const wantsSlide = input.drift && Math.abs(vLong) > TUNING.topSpeed * 0.35;
  const grip = wantsSlide ? TUNING.driftGrip : gripBase;
  vLat *= Math.exp(-grip * dt);

  // Steering turns the nose. The velocity is not turned with it: it keeps its direction in the
  // world, and the gap between the nose and the direction of travel is the slide.
  const steerRate = 2.0 * (0.35 + 0.65 * Math.min(1, Math.abs(vLong) / (TUNING.topSpeed * 0.6)));
  const steerInput = input.left ? -1 : input.right ? 1 : 0;
  kart.steer = steerInput;
  const turn = steerInput * steerRate * (wantsSlide ? TUNING.driftSteer : 1) * Math.sign(vLong || 1) * dt;

  // Back to world velocity in the frame the kart is still pointing in, then turn the nose.
  kart.vx = vLong * cos - vLat * sin;
  kart.vy = vLong * sin + vLat * cos;
  kart.heading += turn;

  // Boost: a straight shove along the nose.
  if (input.boostHeld && kart.boost > 0) {
    kart.boost = Math.max(0, kart.boost - TUNING.boostSpendPerSecond * dt);
    kart.vx += Math.cos(kart.heading) * TUNING.accel * 1.7 * dt;
    kart.vy += Math.sin(kart.heading) * TUNING.accel * 1.7 * dt;
    kart.boosting = true;
  } else {
    kart.boosting = false;
  }

  // A hard ceiling, so neither a long slide nor the boost can run the speed away.
  const ceiling = input.boostHeld && kart.boost > 0 ? TUNING.boostSpeed : TUNING.topSpeed;
  const speedNow = Math.hypot(kart.vx, kart.vy);
  if (speedNow > ceiling) {
    kart.vx *= ceiling / speedNow;
    kart.vy *= ceiling / speedNow;
  }

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;

  kart.speed = Math.hypot(kart.vx, kart.vy);
  const sinN = Math.sin(kart.heading);
  const cosN = Math.cos(kart.heading);
  kart.slip = Math.abs(-kart.vx * sinN + kart.vy * cosN);
  kart.drifting = wantsSlide && kart.slip > TUNING.topSpeed * 0.12;

  // The held slide charges the bar.
  if (kart.drifting && input.throttle) {
    kart.boost = Math.min(1, kart.boost + TUNING.boostChargePerSecond * dt * (0.6 + 0.8 * Math.min(1, kart.slip / 220)));
  }

  // Lap progress: the nearest point on the line, with the start line as the wrap.
  const p = track.project(kart.x, kart.y);
  const total = track.totalLength;
  const wrapped = ((p.progress % total) + total) % total;
  const jumped = wrapped - kart.lastProgress;
  if (jumped < -total / 2) {
    // crossed the line forwards
    kart.lap += 1;
    if (state) state.onLapComplete = true;
  } else if (jumped > total / 2) {
    kart.lap -= 1;
  }
  kart.lastProgress = wrapped;
  kart.progress = wrapped;
  kart.offset = p.offset;

  return kart;
}

/** How far through the lap the kart is, in world units, for ordering against the rivals. */
export function raceDistance(kart, track) {
  return (kart.lap - 1) * track.totalLength + kart.progress;
}
