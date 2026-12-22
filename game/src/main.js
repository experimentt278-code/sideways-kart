import { PALETTE, RACE, TRACK } from "./config.js";
import { createTrack } from "./track.js";
import { createKart, updateKart, raceDistance } from "./kart.js";
import { createRivals, updateRivals } from "./rivals.js";
import { createCamera, project, render } from "./render.js";
import { renderHud } from "./hud.js";
import { createInput } from "./input.js";
import {
  createState,
  startRace,
  tickCountdown,
  tickClock,
  completeLap,
  setPosition,
} from "./state.js";
import { applyShot } from "./shots.js";

const FIXED_DT = 1 / 60;
const canvas = document.getElementById("game");
const ctx = canvas && canvas.getContext("2d");

const track = createTrack();
const kart = createKart(track, track.startProgress, 0);
const state = createState();
const rivals = createRivals(track, RACE.fieldSize - 1);
const camera = createCamera();
const particles = [];
const lapTimes = [];

const items = [];
for (const row of TRACK.itemBoxRows || []) {
  const laneCount = Array.isArray(row.lateral) ? row.lateral : [0];
  const progress = track.startProgress
    + ((Number(row.point) || 0) / (TRACK.centreLine.length || 1)) * track.totalLength;
  for (let index = 0; index < laneCount.length; index += 1) {
    const position = track.toWorld(progress, laneCount[index]);
    items.push({
      ...position,
      offset: laneCount[index],
      progress,
      phase: index * 0.8 + Number(row.point),
      active: true,
    });
  }
}

export const world = {
  track,
  state,
  kart,
  player: kart,
  rivals,
  items,
  itemBoxes: items,
  particles,
  camera,
  elapsed: 0,
  dt: FIXED_DT,
  number: 7,
  lapTimes,
};

const inputControl = createInput(window);
let previousDistance = raceDistance(kart, track);
let accumulator = 0;
let lastTime = 0;
let shotMode = false;

function modulo(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

function spawnSmoke(kart, track, particles) {
  if (!kart.sliding) return;

  const forwardX = Math.cos(kart.angle);
  const forwardY = Math.sin(kart.angle);
  const sideX = -forwardY;
  const sideY = forwardX;

  for (const side of [-1, 1]) {
    const rearX = kart.x - forwardX * 34 + sideX * side * 28;
    const rearY = kart.y - forwardY * 34 + sideY * side * 28;
    particles.push({
      x: rearX,
      y: rearY,
      vx: -forwardX * 28 + sideX * side * 54,
      vy: -forwardY * 28 + sideY * side * 54,
      life: 0.46,
      maxLife: 0.46,
      size: 8 + Math.random() * 5,
    });
  }
}

function updateParticles(dt) {
  for (const particle of particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= Math.exp(-1.8 * dt);
    particle.vy *= Math.exp(-1.8 * dt);
    particle.size += 13 * dt;
  }
  for (let index = particles.length - 1; index >= 0; index -= 1) {
    if (particles[index].life <= 0) particles.splice(index, 1);
  }
}

function drawParticles() {
  if (!ctx || particles.length === 0) return;
  for (const particle of particles) {
    const point = project(camera, canvas.width, canvas.height, particle.x, particle.y, 18);
    if (point.depth < 20 || point.depth > 2600) continue;
    const radius = Math.max(2, particle.size * point.scale);
    ctx.save();
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife) * 0.58;
    ctx.fillStyle = "#dfe8ec";
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function controlsFromInput(input) {
  return {
    throttle: input.up ? 1 : 0,
    brake: input.down ? 1 : 0,
    steer: (input.right ? 1 : 0) - (input.left ? 1 : 0),
    left: input.left,
    right: input.right,
    drift: input.slide,
    slide: input.slide,
    boost: input.boost,
    space: input.boost,
  };
}

export function tick(input = inputControl.input, dt = FIXED_DT) {
  world.dt = dt;

  if (state.phase === "countdown") {
    tickCountdown(state, dt);
  }

  if (state.phase === "racing") {
    const boosting = Boolean(input.boost || input.space) && state.boost > 0;
    updateKart(kart, controlsFromInput(input), track, dt, state);
    tickClock(state, dt, boosting);
    const position = updateRivals(rivals, track, dt, raceDistance(kart, track), state.elapsed);
    setPosition(state, position);

    if (kart.sliding) spawnSmoke(kart, track, particles);

    const distance = raceDistance(kart, track);
    if (
      previousDistance > track.totalLength * 0.65
      && distance < track.totalLength * 0.35
    ) {
      lapTimes.push(state.lapTime);
      world.lapTimes = lapTimes.slice();
      completeLap(state);
    }
    previousDistance = distance;

    for (const item of items) {
      if (!item.active) continue;
      if (Math.hypot(kart.x - item.x, kart.y - item.y) < 72) {
        item.active = false;
        world.heldItem = world.heldItem || "BOOST";
        state.boost = Math.min(1, state.boost + 0.22);
        state.message = "Item!";
      }
    }

    world.boosting = boosting;
  } else {
    world.boosting = false;
  }

  updateParticles(dt);
  world.elapsed = state.phase === "racing" ? state.elapsed : world.elapsed;
}

export function restart() {
  startRace(state);
  Object.assign(kart, createKart(track, track.startProgress, 0));
  rivals.splice(0, rivals.length, ...createRivals(track, RACE.fieldSize - 1));
  particles.length = 0;
  lapTimes.length = 0;
  world.elapsed = 0;
  world.heldItem = "EMPTY";
  world.boosting = false;
  previousDistance = raceDistance(kart, track);
  accumulator = 0;
}

export function draw() {
  if (!ctx) return;
  world.elapsed = state.phase === "racing" ? state.elapsed : world.elapsed;
  world.dt = FIXED_DT;
  render(ctx, canvas.width, canvas.height, world);
  drawParticles();
  renderHud(ctx, canvas.width, canvas.height, world);
}

function stepFixedLoop() {
  const input = inputControl.sample();
  accumulator += FIXED_DT;
  while (accumulator >= FIXED_DT) {
    tick(input, FIXED_DT);
    accumulator -= FIXED_DT;
  }
  inputControl.endFrame();
  draw();
}

window.addEventListener("keydown", (event) => {
  const key = String(event.code || event.key || "").toLowerCase();
  if ((key === "enter" || key === "numpadenter") && state.phase === "title") {
    event.preventDefault();
    startRace(state);
  } else if ((key === "keyr" || key === "r") && state.phase === "finished") {
    event.preventDefault();
    restart();
  }
});

const params = new URLSearchParams(window.location.search);
const shotName = params.get("shot");
if (shotName) {
  shotMode = true;
  applyShot(world, shotName, params.get("seed") || "0", {
    tick: (shotWorld, input, dt) => tick.call(null, input, dt),
    draw,
  });
  draw();
} else {
  draw();
  function frame(time) {
    const rawDelta = lastTime === 0 ? FIXED_DT : (time - lastTime) / 1000;
    lastTime = time;
    accumulator = Math.min(accumulator + Math.max(0, rawDelta), FIXED_DT * 8);
    stepFixedLoop();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
