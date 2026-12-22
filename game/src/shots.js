// SIDEWAYS - the four screenshot frames.
//
// A screenshot is the game playing itself for a fixed number of steps with a fixed script, so the
// same build always produces the same frame. shots.json in the repository root names them and the
// query each one asks for; the capture step opens game/index.html?shot=<name>&seed=1 and saves the
// canvas.

import { RACE } from './config.js';
import { scriptedInput } from './input.js';
import { startRace, say } from './state.js';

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
    run(world, tick, scriptedInput({ throttle: true }), 30);
    run(world, tick, scriptedInput({ throttle: true, right: true, drift: true }), 54);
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
    run(world, tick, scriptedInput({ throttle: false }), 2);
    return;
  }
}

function placeGrid(world) {
  const { kart, track, rivals } = world;
  const line = track.startProgress;
  const slot = track.toWorld(line + 24, 0.28);
  kart.x = slot.x;
  kart.y = slot.y;
  kart.heading = Math.atan2(slot.frame.ty, slot.frame.tx);
  kart.progress = line + 24;
  kart.lastProgress = line + 24;

  rivals.forEach((r, i) => {
    const row = Math.floor(i / 2) + 1;
    const side = i % 2 === 0 ? -0.4 : 0.4;
    const p = line - row * 64 - (i % 2) * 16;
    const w = track.toWorld(p, side);
    r.x = w.x;
    r.y = w.y;
    r.heading = Math.atan2(w.frame.ty, w.frame.tx);
    r.progress = ((p % track.totalLength) + track.totalLength) % track.totalLength;
  });
}

function run(world, tick, input, steps) {
  for (let i = 0; i < steps; i++) tick(world, input, 1 / 60);
}
