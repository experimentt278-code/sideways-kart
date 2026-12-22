// SIDEWAYS - the top-level race loop.
//
// The page owns one canvas and one race. This module assembles their shared state, advances it in
// fixed 60 Hz steps, and paints the scene followed by its HUD. The shot query parameter selects a
// repeatable setup from shots.js for screenshots.

import { PALETTE, RACE, TRACK } from './config.js';
import { createTrack } from './track.js';
import { createKart, updateKart, raceDistance } from './kart.js';
import { createRivals, updateRivals, rivalDistance } from './rivals.js';
import { createCamera, updateCamera, render } from './render.js';
import { renderHud } from './hud.js';
import { createInput, scriptedInput } from './input.js';
import { createRaceState, startRace, tickCountdown, tickClock, completeLap, setPosition, say, tickMessage } from './state.js';
import { applyShot, shotNames } from './shots.js';

const canvas = document.getElementById('game');
const context = canvas.getContext('2d');
const query = new URLSearchParams(window.location.search);
const shotName = query.get('shot');
const seed = Number(query.get('seed') || 1);

const world = makeWorld();
const controls = createInput(window);

if (shotName) {
  playShot(shotName);
} else {
  let previousTime = performance.now();
  let accumulated = 0;
  const frameStep = 1 / 60;

  function animate(now) {
    accumulated += Math.min(0.1, (now - previousTime) / 1000);
    previousTime = now;

    while (accumulated >= frameStep) {
      advance(world, controls.sample(), frameStep);
      controls.endFrame();
      accumulated -= frameStep;
    }

    paint(world);
    requestAnimationFrame(animate);
  }

  requestAnimationFrame(animate);
}

function makeWorld() {
  const circuit = createTrack();
  const race = createRaceState();
  const player = createKart(circuit, circuit.startProgress, 0);
  const opponents = createRivals(circuit, RACE.fieldSize - 1);
  const pickups = [];

  for (const row of TRACK.itemBoxRows) {
    const distance = (row / 16) * circuit.totalLength;
    for (const lane of [-0.45, 0, 0.45]) {
      const location = circuit.toWorld(distance, lane);
      pickups.push({ x: location.x, y: location.y, lift: 26, alive: true });
    }
  }

  return {
    track: circuit,
    state: race,
    kart: player,
    rivals: opponents,
    items: pickups,
    particles: [],
    camera: createCamera(),
    time: 0,
    onLapComplete: false,
  };
}

function advance(worldState, input, dt) {
  const { state, kart, track, rivals } = worldState;
  worldState.time += dt;

  if (state.phase === 'title') {
    if (input.anyPressed) startRace(state);
    updateCamera(worldState.camera, track, kart, dt);
    return;
  }

  if (state.phase === 'finished') {
    if (input.pressed && input.pressed.has('KeyR')) {
      Object.assign(worldState, makeWorld());
    }
    tickMessage(state, dt);
    return;
  }

  if (tickCountdown(state, dt)) say(state, 'Go!', 1);

  if (state.phase === 'racing') {
    worldState.onLapComplete = false;
    updateKart(kart, input, track, dt, worldState);
    tickClock(state, dt);

    if (worldState.onLapComplete) {
      const outcome = completeLap(state);
      if (outcome === 'finish') say(state, '', 0);
    }

    emitTyreSmoke(worldState, dt);
    const place = updateRivals(rivals, track, dt, raceDistance(kart, track), worldState.time);
    setPosition(state, place);
    kart.boosting = kart.boost > 0 && input.boostHeld;
  }

  tickMessage(state, dt);
  moveParticles(worldState, dt);
  updateCamera(worldState.camera, track, kart, dt);
}

function emitTyreSmoke(worldState, dt) {
  const { kart, particles } = worldState;
  if (!kart.drifting) return;

  const chance = 22 * Math.min(1, kart.slip / 200);
  const requested = Math.random() < chance * dt ? 1 : 0;
  const sinHeading = Math.sin(kart.heading);
  const cosHeading = Math.cos(kart.heading);

  for (let puff = 0; puff < Math.max(requested, 1); puff++) {
    for (const side of [-1, 1]) {
      if (Math.random() > 0.55) continue;

      const rearOffset = 14;
      const tyreOffset = side * 17;
      particles.push({
        x: kart.x - cosHeading * rearOffset - sinHeading * tyreOffset,
        y: kart.y - sinHeading * rearOffset + cosHeading * tyreOffset,
        vx: -cosHeading * 26 + sinHeading * side * 34 + (Math.random() - 0.5) * 18,
        vy: -sinHeading * 26 - cosHeading * side * 34 + (Math.random() - 0.5) * 18,
        radius: 7 + Math.random() * 5,
        life: 0.75,
        maxLife: 0.75,
        grow: 34,
      });
    }
  }

  if (particles.length > 220) particles.splice(0, particles.length - 220);
}

function moveParticles(worldState, dt) {
  for (let index = worldState.particles.length - 1; index >= 0; index--) {
    const particle = worldState.particles[index];
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.radius += particle.grow * dt;
    if (particle.life <= 0) worldState.particles.splice(index, 1);
  }
}

function paint(worldState) {
  const { width, height } = canvas;
  render(context, width, height, worldState);
  renderHud(context, width, height, worldState);
}

// Fixed shot presets let screenshots use known race conditions.
function playShot(name) {
  if (!shotNames().includes(name)) {
    console.warn(`unknown shot "${name}", using drift`);
    name = 'drift';
  }
  applyShot(world, name, seed, { tick: advance, draw: paint });
  paint(world);
}
