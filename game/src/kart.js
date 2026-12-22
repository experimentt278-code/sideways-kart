const { KART } = require("./config");

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function amount(value) {
  if (value === true) return 1;
  if (value === false || !Number.isFinite(value)) return 0;
  return clamp(value, 0, 1);
}

function modulo(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

function createKart(track, progress, offset) {
  const world = track.toWorld(progress, offset);
  const frame = world.frame || track.frameAt(progress);
  return {
    x: world.x,
    y: world.y,
    vx: 0,
    vy: 0,
    angle: Math.atan2(frame.ty, frame.tx),
    boost: 0,
    sliding: false,
  };
}

function updateKart(kart, input, track, dt, state) {
  if (!Number.isFinite(dt) || dt <= 0) return kart;

  const controls = input || {};
  const throttle = amount(controls.throttle);
  const brake = amount(controls.brake);
  const steer = Number.isFinite(controls.steer)
    ? clamp(controls.steer, -1, 1)
    : (controls.left ? -1 : 0) + (controls.right ? 1 : 0);
  const drifting = Boolean(controls.drift || controls.slide);
  const forwardX = Math.cos(kart.angle);
  const forwardY = Math.sin(kart.angle);

  const onTrack = typeof track.isOnTrack !== "function" || track.isOnTrack(kart.x, kart.y);
  const grip = drifting
    ? KART.driftGrip
    : (onTrack ? KART.gripHigh : KART.gripLow);
  const offTrackScale = onTrack ? 1 : KART.offTrackScale;
  const turnRate = drifting ? KART.driftSteer : 1;

  kart.angle += steer * turnRate * dt;

  const noseX = Math.cos(kart.angle);
  const noseY = Math.sin(kart.angle);
  let forwardSpeed = kart.vx * noseX + kart.vy * noseY;
  let sideSpeed = -kart.vx * noseY + kart.vy * noseX;

  forwardSpeed +=
    (throttle * KART.acceleration - brake * KART.brake) *
    offTrackScale *
    dt;

  const boostMeter = state && Number.isFinite(state.boost) ? state.boost : kart.boost;
  const boosting = Boolean(controls.space || controls.boost) && boostMeter > 0;
  if (boosting) {
    const boostSpend = KART.boostSpend * dt;
    const boostFraction = boostSpend > 0 ? Math.min(1, boostMeter / boostSpend) : 0;
    const remainingBoost = Math.max(0, boostMeter - boostSpend);
    forwardSpeed += KART.boostSpeed * offTrackScale * dt * boostFraction;
    if (state && Number.isFinite(state.boost)) state.boost = remainingBoost;
    kart.boost = remainingBoost;
  } else {
    kart.boost = boostMeter;
  }

  sideSpeed *= Math.exp(-grip * dt);
  kart.sliding = Math.abs(sideSpeed) > Math.max(8, Math.abs(forwardSpeed) * 0.05);

  const maxSpeed = (boosting ? KART.boostSpeed : KART.topSpeed) * offTrackScale;
  let velocityX = noseX * forwardSpeed - noseY * sideSpeed;
  let velocityY = noseY * forwardSpeed + noseX * sideSpeed;
  const speed = Math.hypot(velocityX, velocityY);
  if (speed > maxSpeed) {
    const scale = maxSpeed / speed;
    velocityX *= scale;
    velocityY *= scale;
  }

  if (kart.sliding && throttle > 0) {
    const chargeRate = KART.boostCharge * dt;
    const currentBoost = state && Number.isFinite(state.boost) ? state.boost : kart.boost;
    const chargedBoost = Math.min(1, currentBoost + chargeRate);
    if (state && Number.isFinite(state.boost)) state.boost = chargedBoost;
    kart.boost = chargedBoost;
  }

  kart.vx = velocityX;
  kart.vy = velocityY;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  return kart;
}

function raceDistance(kart, track) {
  const projection = track.project(kart.x, kart.y);
  return modulo(projection.progress - (track.startProgress || 0), track.totalLength);
}

module.exports = { createKart, updateKart, raceDistance };
