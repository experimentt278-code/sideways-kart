// SIDEWAYS - the four screenshot frames.
//
// A screenshot is the game playing itself for a fixed number of steps with a fixed script, so the
// same build always produces the same frame. shots.json in the repository root names them and the
// query each one asks for; the capture step opens game/index.html?shot=<name>&seed=1 and saves the
// canvas.

import { RACE } from './config.js';
import { scriptedInput } from './input.js';
import { startRace, say } from './state.js';
import { updateCamera } from './render.js';

const SHOTS = ['start', 'drift', 'boost', 'end'];

export function shotNames() {
  return SHOTS.slice();
}

export function applyShot(world, name, seed, hooks) {
  const { tick, draw } = hooks;
  const { state, kart, track, rivals } = world;

  if (name === 'start') {
    // the grid: our kart on the line, the field staggered behind and beside it
    state.phase = 'countdown';
    state.countdown = 2.4;
    say(state, 'Ready', 2);
    placeGrid(world);
    run(world, tick, scriptedInput({ throttle: false }), 12);
    return;
  }

  if (name === 'drift') {
    // the cover: hard into a corner, sliding, the bar at four fifths
    startRace(state);
    state.phase = 'racing';
    kart.boost = 0.8;
    kart.lap = 1;
    state.position = 4;
    run(world, tick, scriptedInput({ throttle: true }), 44);
    run(world, tick, scriptedInput({ throttle: true, right: true, drift: true }), 20);
    run(world, tick, scriptedInput({ throttle: true, drift: true }), 6);
    placeAround(world, 3);
    state.position = 4;
    kart.boost = 0.8;
    say(state, '', 0);
    return;
  }

  if (name === 'boost') {
    // spending the bar on the exit, alongside a rival
    startRace(state);
    state.phase = 'racing';
    kart.boost = 1;
    state.position = 3;
    run(world, tick, scriptedInput({ throttle: true }), 40);
    run(world, tick, scriptedInput({ throttle: true, right: true, drift: true }), 30);
    run(world, tick, scriptedInput({ throttle: true, boostHeld: true }), 18);
    placeAround(world, 2);
    state.position = 3;
    say(state, '', 0);
    return;
  }

  if (name === 'end') {
    // the finish screen with a placing and the lap times
    startRace(state);
    state.phase = 'finished';
    state.position = 2;
    state.placing = 2;
    state.fieldSize = RACE.fieldSize;
    state.elapsed = 148.62;
    state.finishTime = 148.62;
    state.bestLap = 47.31;
    state.lapTimes = [50.12, 47.31, 51.19];
    state.lap = RACE.laps;
    state.message = '';
    // park the finished kart just past the line, on the road, so the backdrop is the circuit
    const slot = track.toWorld(track.startProgress + 30, 0.15);
    kart.x = slot.x;
    kart.y = slot.y;
    kart.heading = Math.atan2(slot.frame.ty, slot.frame.tx);
    kart.progress = track.startProgress + 30;
    kart.lastProgress = kart.progress;
    kart.vx = 0;
    kart.vy = 0;
    kart.speed = 0;
    world.camera.ready = false;
    updateCamera(world.camera, track, kart, 1);
    run(world, tick, scriptedInput({ throttle: false }), 2);
    return;
  }
}

function placeGrid(world) {
  const { kart, track, rivals } = world;
  const line = track.startProgress;
  // our kart on the back row of the grid, the field lined up ahead of it towards the line
  const slot = track.toWorld(line - 150, 0.3);
  kart.x = slot.x;
  kart.y = slot.y;
  kart.heading = Math.atan2(slot.frame.ty, slot.frame.tx);
  kart.progress = line - 150;
  kart.lastProgress = line - 150;

  rivals.forEach((r, i) => {
    const row = Math.floor(i / 2) + 1;
    const side = i % 2 === 0 ? -0.42 : 0.42;
    const p = line - 120 + row * 52 - (i % 2) * 14;
    const w = track.toWorld(p, side);
    r.x = w.x;
    r.y = w.y;
    r.heading = Math.atan2(w.frame.ty, w.frame.tx);
    r.progress = ((p % track.totalLength) + track.totalLength) % track.totalLength;
  });
}

/** Put `ahead` rivals in front of the kart and the rest behind it, for a frame that shows a real place. */
function placeAround(world, ahead) {
  const { kart, track, rivals } = world;
  rivals.forEach((r, i) => {
    const gap = i < ahead ? 90 + i * 52 : -(240 + (i - ahead) * 90);
    const p = ((kart.progress + gap) % track.totalLength + track.totalLength) % track.totalLength;
    const w = track.toWorld(p, i % 2 === 0 ? -0.3 : 0.3);
    r.x = w.x;
    r.y = w.y;
    r.progress = p;
    r.heading = Math.atan2(w.frame.ty, w.frame.tx);
    r.lap = kart.lap;
  });
}

function run(world, tick, input, steps) {
  for (let i = 0; i < steps; i++) tick(world, input, 1 / 60);
}
