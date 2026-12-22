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
  const wantsSlide = input.drift && Math.abs(vLong) > TUNING.topSpeed * 0.45;
  const grip = wantsSlide ? TUNING.driftGrip : gripBase;
  vLat *= Math.exp(-grip * dt);

  // Steering turns the nose; at speed a slide turns it further than the velocity follows.
  const steerRate = 2.4 * (0.35 + 0.65 * Math.min(1, Math.abs(vLong) / (TUNING.topSpeed * 0.6)));
  const steerInput = input.left ? -1 : input.right ? 1 : 0;
  kart.steer = steerInput;
  const turn = steerInput * steerRate * (wantsSlide ? TUNING.driftSteer : 1) * Math.sign(vLong || 1) * dt;
  kart.heading += turn;
  // The nose turning away from the travel is what puts speed into the sideways part.
  vLat += vLong * Math.sin(turn) * (wantsSlide ? 1.35 : 0.55);

  // Back to world velocity.
  const sin2 = Math.sin(kart.heading);
  const cos2 = Math.cos(kart.heading);
  kart.vx = vLong * cos2 - vLat * sin2;
  kart.vy = vLong * sin2 + vLat * cos2;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;

  kart.speed = Math.hypot(kart.vx, kart.vy);
  kart.slip = Math.abs(vLat);
  kart.drifting = wantsSlide && kart.slip > TUNING.topSpeed * 0.12;

  // Boost: a held slide with the throttle charges the bar, space spends it.
  if (kart.drifting && input.throttle) kart.boost = Math.min(1, kart.boost + TUNING.boostChargePerSecond * dt * (0.6 + 0.8 * Math.min(1, kart.slip / 220)));
  if (input.boostHeld && kart.boost > 0) {
    kart.boost = Math.max(0, kart.boost - TUNING.boostSpendPerSecond * dt);
    kart.vx += cos2 * TUNING.accel * 1.9 * dt;
    kart.vy += sin2 * TUNING.accel * 1.9 * dt;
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
