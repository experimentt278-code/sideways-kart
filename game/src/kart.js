// Kart motion is tracked in world space; the heading only defines the local forward axis.
import { TUNING } from './config.js';

export function createKart(track, progress, offset) {
  const spawn = track.toWorld(progress, offset);
  const lapProgress = progress % track.totalLength;

  return {
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    heading: Math.atan2(spawn.frame.ty, spawn.frame.tx),
    steer: 0,
    boost: 0,
    drifting: false,
    slip: 0,
    speed: 0,
    onTrack: true,
    progress: lapProgress,
    lastProgress: lapProgress,
    lap: 1,
    offset,
  };
}

export function updateKart(kart, input, track, dt, state) {
  const forwardX = Math.cos(kart.heading);
  const forwardY = Math.sin(kart.heading);

  // Resolve world velocity into the kart's forward and sideways axes.
  let forwardSpeed = kart.vx * forwardX + kart.vy * forwardY;
  let sideSpeed = -kart.vx * forwardY + kart.vy * forwardX;
  const offTrack = !track.isOnTrack(kart.x, kart.y);
  kart.onTrack = !offTrack;

  const pace = Math.min(1, Math.abs(forwardSpeed) / TUNING.topSpeed);
  const forwardLimit =
    (input.boostHeld && kart.boost > 0 ? TUNING.boostSpeed : TUNING.topSpeed) *
    (offTrack ? TUNING.offTrackSpeedScale : 1);

  if (input.throttle) {
    forwardSpeed += TUNING.accel * dt * (offTrack ? 0.6 : 1);
  }
  if (input.brake) {
    forwardSpeed -= (forwardSpeed > 0 ? TUNING.brake : TUNING.accel * 0.55) * dt;
  } else if (!input.throttle) {
    forwardSpeed *= 1 - 0.7 * dt;
  }
  forwardSpeed = Math.max(
    -TUNING.reverseSpeed,
    Math.min(forwardLimit, forwardSpeed),
  );

  const normalGrip =
    TUNING.gripLow + (TUNING.gripHigh - TUNING.gripLow) * (1 - pace);
  const sliding = input.drift && Math.abs(forwardSpeed) > TUNING.topSpeed * 0.35;
  sideSpeed *= Math.exp(-(sliding ? TUNING.driftGrip : normalGrip) * dt);

  // Rotate the heading independently, leaving the velocity pointed along its old world course.
  const steering = input.left ? -1 : input.right ? 1 : 0;
  const steeringRate =
    2 * (0.35 + 0.65 * Math.min(1, Math.abs(forwardSpeed) / (TUNING.topSpeed * 0.6)));
  kart.steer = steering;
  kart.vx = forwardSpeed * forwardX - sideSpeed * forwardY;
  kart.vy = forwardSpeed * forwardY + sideSpeed * forwardX;
  kart.heading +=
    steering *
    steeringRate *
    (sliding ? TUNING.driftSteer : 1) *
    Math.sign(forwardSpeed || 1) *
    dt;

  if (input.boostHeld && kart.boost > 0) {
    kart.boost = Math.max(0, kart.boost - TUNING.boostSpendPerSecond * dt);
    kart.vx += Math.cos(kart.heading) * TUNING.accel * 1.7 * dt;
    kart.vy += Math.sin(kart.heading) * TUNING.accel * 1.7 * dt;
    kart.boosting = true;
  } else {
    kart.boosting = false;
  }

  // Bound the complete world velocity, including any boost impulse.
  const speedLimit =
    input.boostHeld && kart.boost > 0 ? TUNING.boostSpeed : TUNING.topSpeed;
  const magnitude = Math.hypot(kart.vx, kart.vy);
  if (magnitude > speedLimit) {
    const scale = speedLimit / magnitude;
    kart.vx *= scale;
    kart.vy *= scale;
  }

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = Math.hypot(kart.vx, kart.vy);
  kart.slip = Math.abs(
    -kart.vx * Math.sin(kart.heading) + kart.vy * Math.cos(kart.heading),
  );
  kart.drifting = sliding && kart.slip > TUNING.topSpeed * 0.12;

  if (kart.drifting && input.throttle) {
    const slideCharge = TUNING.boostChargePerSecond * dt *
      (0.6 + 0.8 * Math.min(1, kart.slip / 220));
    kart.boost = Math.min(1, kart.boost + slideCharge);
  }

  // Project to the centre line; crossing its start point wraps the lap count.
  const projection = track.project(kart.x, kart.y);
  const lapLength = track.totalLength;
  const progress = ((projection.progress % lapLength) + lapLength) % lapLength;
  const progressDelta = progress - kart.lastProgress;
  if (progressDelta < -lapLength / 2) {
    kart.lap += 1;
    if (state) state.onLapComplete = true;
  } else if (progressDelta > lapLength / 2) {
    kart.lap -= 1;
  }
  kart.lastProgress = progress;
  kart.progress = progress;
  kart.offset = projection.offset;

  return kart;
}

/** Return the kart's cumulative course distance for race ordering. */
export function raceDistance(kart, track) {
  return (kart.lap - 1) * track.totalLength + kart.progress;
}
