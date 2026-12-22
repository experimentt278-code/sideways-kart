import { createTrack } from "./track.js";
import { createKart } from "./kart.js";
import { createRivals } from "./rivals.js";
import { createCamera } from "./render.js";

const SHOT_NAMES = ["start", "drift", "boost", "end"];
const FIXED_DT = 1 / 60;

function seedValue(seed) {
  const text = String(seed ?? 0);
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function setKartOnTrack(kart, track, progress, offset = 0, speed = 0, angleOffset = 0) {
  const position = track.toWorld(progress, offset);
  const frame = position.frame;
  kart.x = position.x;
  kart.y = position.y;
  kart.angle = Math.atan2(frame.ty, frame.tx) + angleOffset;
  kart.vx = frame.tx * speed;
  kart.vy = frame.ty * speed;
  kart.sliding = false;
  return kart;
}

function placeRivals(rivals, track, progress, gaps, spread = 1) {
  rivals.forEach((rival, index) => {
    const gap = gaps[index % gaps.length];
    rival.distance = progress + gap;
    rival.lane = ((index % 3) - 1) * 150 * spread;
    const position = track.toWorld(rival.distance, rival.lane);
    rival.x = position.x;
    rival.y = position.y;
    rival.color = ["#45d6cb", "#f0ca42", "#cf5be5", "#e7e8e4"][index % 4];
  });
}

function prepareWorld(world, seed) {
  if (!world || typeof world !== "object") {
    throw new TypeError("world must be an object");
  }

  const track = createTrack();
  const state = {
    lap: 1,
    totalLaps: 3,
    position: 8,
    elapsed: 0,
    lapTime: 0,
    bestLap: null,
    boost: 1,
    message: "",
    phase: "racing",
    countdown: 0,
    lapStartedAt: 0,
  };
  const kart = createKart(track, track.startProgress, 0);
  const rivals = createRivals(track);
  const variance = (seedValue(seed) % 17) - 8;

  Object.assign(world, {
    track,
    state,
    kart,
    player: kart,
    rivals,
    camera: createCamera(),
    elapsed: 0,
    dt: FIXED_DT,
    number: 7,
    lapTimes: [],
  });

  return { track, state, kart, rivals, variance };
}

function stepShot(world, hooks, inputs) {
  for (const input of inputs) {
    hooks.tick(world, input, FIXED_DT);
  }
  hooks.draw(world);
  return world;
}

function tickShot(world, hooks, inputs) {
  for (const input of inputs) {
    hooks.tick(world, input, FIXED_DT);
  }
}

function startShot(world, hooks, seed) {
  const { track, state, kart, rivals, variance } = prepareWorld(world, seed);
  const progress = track.startProgress - 520;
  setKartOnTrack(kart, track, progress, 0, 0);
  placeRivals(rivals, track, track.startProgress, [-120, -245, -370, -495, -620, -745, -870], 0.7);
  state.phase = "countdown";
  state.countdown = 3;
  state.message = "3";
  state.position = 8;
  state.boost = 1;
  state.elapsed = Math.abs(variance) / 1000;
  world.elapsed = state.elapsed;

  return stepShot(world, hooks, Array.from({ length: 8 }, () => ({
    up: false,
    down: false,
    left: false,
    right: false,
    slide: false,
    boost: false,
  })));
}

function driftShot(world, hooks, seed) {
  const { track, state, kart, rivals, variance } = prepareWorld(world, seed);
  Object.assign(world.camera, {
    height: 240,
    followDistance: 350,
    horizon: 110,
  });
  const progress = track.totalLength * 0.12 + variance;
  const frame = track.frameAt(progress);
  const turn = Math.atan2(
    frame.tx * track.frameAt(progress + 180).ty - frame.ty * track.frameAt(progress + 180).tx,
    frame.tx * track.frameAt(progress + 180).tx + frame.ty * track.frameAt(progress + 180).ty,
  );
  setKartOnTrack(kart, track, progress, frame.halfWidth * 0.68, 285, turn + 0.42);
  kart.sliding = true;
  placeRivals(rivals, track, progress, [-280, -155, -40, 48, 170, 295, 430], 0.9);
  state.phase = "racing";
  state.lap = 1;
  state.position = 4;
  state.boost = 0.8;
  world.heldItem = { name: "BOOST", type: "boost" };
  state.elapsed = 36.4 + (seedValue(seed) % 300) / 1000;
  state.lapTime = 18.2;
  state.lapStartedAt = state.elapsed - state.lapTime;
  world.elapsed = state.elapsed;

  const inputs = Array.from({ length: 18 }, () => ({
    up: true,
    down: false,
    left: turn < 0,
    right: turn >= 0,
    slide: true,
    boost: false,
  }));
  tickShot(world, hooks, inputs);

  state.position = 4;
  state.lap = 1;
  state.boost = 0.8;
  kart.sliding = true;
  world.elapsed = state.elapsed;
  hooks.draw(world);
  return world;
}

function boostShot(world, hooks, seed) {
  const { track, state, kart, rivals, variance } = prepareWorld(world, seed);
  const progress = track.totalLength * 0.34 + variance;
  setKartOnTrack(kart, track, progress, -30, 430);
  placeRivals(rivals, track, progress, [-360, -245, -135, 32, 235, 380, 520], 0.35);
  state.phase = "racing";
  state.lap = 3;
  state.position = 3;
  state.boost = 0.62;
  state.elapsed = 71.8 + (seedValue(seed) % 300) / 1000;
  state.lapTime = 24.7;
  state.lapStartedAt = state.elapsed - state.lapTime;
  world.elapsed = state.elapsed;

  const inputs = Array.from({ length: 16 }, () => ({
    up: true,
    down: false,
    left: false,
    right: false,
    slide: false,
    boost: true,
  }));
  tickShot(world, hooks, inputs);

  state.position = 3;
  world.boosting = true;
  world.boostSpent = true;
  hooks.draw(world);
  return world;
}

function endShot(world, hooks, seed) {
  const { track, state, kart, rivals, variance } = prepareWorld(world, seed);
  const progress = track.startProgress + track.totalLength - 180;
  setKartOnTrack(kart, track, progress, 0, 0);
  placeRivals(rivals, track, progress, [-420, -300, -190, -80, 95, 220, 350], 0.6);
  const lapTimes = [25.184, 24.763, 23.921 + (seedValue(seed) % 80) / 1000];
  state.phase = "finished";
  state.lap = state.totalLaps;
  state.position = 2 + (Math.abs(variance) % 3);
  state.elapsed = lapTimes.reduce((total, time) => total + time, 0);
  state.lapTime = lapTimes[lapTimes.length - 1];
  state.bestLap = Math.min(...lapTimes);
  state.lapTimes = lapTimes.slice();
  const suffix = ({ 1: "st", 2: "nd", 3: "rd" }[state.position] ?? "th");
  state.message = `Finished ${state.position}${suffix}`;
  world.elapsed = state.elapsed;
  world.lapTimes = lapTimes.slice();

  return stepShot(world, hooks, [{ up: false, down: false, left: false, right: false, slide: false, boost: false }]);
}

function shotNames() {
  return SHOT_NAMES.slice();
}

function applyShot(world, name, seed, hooks) {
  if (!hooks || typeof hooks.tick !== "function" || typeof hooks.draw !== "function") {
    throw new TypeError("hooks must provide tick and draw functions");
  }

  switch (name) {
    case "start":
      return startShot(world, hooks, seed);
    case "drift":
      return driftShot(world, hooks, seed);
    case "boost":
      return boostShot(world, hooks, seed);
    case "end":
      return endShot(world, hooks, seed);
    default:
      throw new RangeError(`Unknown shot: ${name}`);
  }
}

export { shotNames, applyShot };
