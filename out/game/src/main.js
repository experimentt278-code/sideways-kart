// SIDEWAYS - the loop that ties it together.
//
// One canvas, one race. main.js builds the world, steps it at a fixed 60 Hz, and draws the frame and
// the HUD. It also answers `?shot=<name>` with a deterministic frame from shots.js, which is how the
// screenshots are taken: same code, same numbers, every time.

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
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 1);

const world = buildWorld();
const keyboard = createInput(window);

if (shot) {
  runShot(shot);
} else {
  let last = performance.now();
  let acc = 0;
  const step = 1 / 60;
  const frame = (now) => {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= step) {
      tick(world, keyboard.sample(), step);
      keyboard.endFrame();
      acc -= step;
    }
    draw(world);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function buildWorld() {
  const track = createTrack();
  const state = createRaceState();
  const kart = createKart(track, track.startProgress, 0);
  const rivals = createRivals(track, RACE.fieldSize - 1);
  const items = [];
  for (const row of TRACK.itemBoxRows) {
    const progress = (row / 16) * track.totalLength;
    for (const offset of [-0.45, 0, 0.45]) {
      const w = track.toWorld(progress, offset);
      items.push({ x: w.x, y: w.y, lift: 26, alive: true });
    }
  }
  return {
    track,
    state,
    kart,
    rivals,
    items,
    particles: [],
    camera: createCamera(),
    time: 0,
    onLapComplete: false,
  };
}

function tick(w, input, dt) {
  const { state, kart, track, rivals } = w;
  w.time += dt;

  if (state.phase === 'title') {
    if (input.anyPressed) startRace(state);
    updateCamera(w.camera, track, kart, dt);
    return;
  }
  if (state.phase === 'finished') {
    if (input.pressed && input.pressed.has('KeyR')) {
      Object.assign(w, buildWorld());
    }
    tickMessage(state, dt);
    return;
  }

  if (tickCountdown(state, dt)) {
    say(state, 'Go!', 1);
  }

  if (state.phase === 'racing') {
    w.onLapComplete = false;
    updateKart(kart, input, track, dt, w);
    tickClock(state, dt);
    if (w.onLapComplete) {
      const result = completeLap(state);
      if (result === 'finish') {
        say(state, '', 0);
      }
    }
    spawnSmoke(w, dt);
    const place = updateRivals(rivals, track, dt, raceDistance(kart, track), w.time);
    setPosition(state, place);
    if (kart.boost > 0 && input.boostHeld) kart.boosting = true;
    else kart.boosting = false;
  }

  tickMessage(state, dt);
  updateParticles(w, dt);
  updateCamera(w.camera, track, kart, dt);
}

function spawnSmoke(w, dt) {
  const { kart, particles } = w;
  if (!kart.drifting) return;
  const rate = 22 * Math.min(1, kart.slip / 200);
  const count = Math.random() < rate * dt ? 1 : 0;
  const sin = Math.sin(kart.heading);
  const cos = Math.cos(kart.heading);
  for (let i = 0; i < Math.max(count, 1); i++) {
    for (const side of [-1, 1]) {
      if (Math.random() > 0.55) continue;
      const back = 14;
      const out = side * 17;
      // each puff leaves its own tyre and spreads outward, so the two arcs read as two arcs
      particles.push({
        x: kart.x - cos * back - sin * out,
        y: kart.y - sin * back + cos * out,
        vx: -cos * 26 + sin * side * 34 + (Math.random() - 0.5) * 18,
        vy: -sin * 26 - cos * side * 34 + (Math.random() - 0.5) * 18,
        radius: 7 + Math.random() * 5,
        life: 0.75,
        maxLife: 0.75,
        grow: 34,
      });
    }
  }
  if (particles.length > 220) particles.splice(0, particles.length - 220);
}

function updateParticles(w, dt) {
  for (let i = w.particles.length - 1; i >= 0; i--) {
    const p = w.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.radius += p.grow * dt;
    if (p.life <= 0) w.particles.splice(i, 1);
  }
}

function draw(w) {
  const width = canvas.width;
  const height = canvas.height;
  render(ctx, width, height, w);
  renderHud(ctx, width, height, w);
}

// ---------- deterministic frames for the screenshots ----------

function runShot(name) {
  if (!shotNames().includes(name)) {
    console.warn(`unknown shot "${name}", using drift`);
    name = 'drift';
  }
  applyShot(world, name, seed, { tick, draw });
  draw(world);
}
