// Fixed driving sequences used to compose the four gallery frames.

import { RACE } from './config.js';
import { scriptedInput } from './input.js';
import { startRace, say } from './state.js';
import { updateCamera } from './render.js';

const SHOT_NAMES = ['start', 'drift', 'boost', 'end'];

export function shotNames() {
  return SHOT_NAMES.slice();
}

export function applyShot(world, name, seed, hooks) {
  const { tick, draw } = hooks;
  const { state, kart, track } = world;

  if (name === 'start') {
    state.phase = 'countdown';
    state.countdown = 2.4;
    say(state, 'Ready', 2);
    setGrid(world);
    advance(world, tick, scriptedInput({ throttle: false }), 12);
    return;
  }

  if (name === 'drift') {
    startRace(state);
    state.phase = 'racing';
    kart.boost = 0.8;
    kart.lap = 1;
    state.position = 4;
    advance(world, tick, scriptedInput({ throttle: true }), 44);
    advance(world, tick, scriptedInput({ throttle: true, right: true, drift: true }), 20);
    advance(world, tick, scriptedInput({ throttle: true, drift: true }), 6);
    arrangeField(world, 3);
    state.position = 4;
    kart.boost = 0.8;
    say(state, '', 0);
    return;
  }

  if (name === 'boost') {
    startRace(state);
    state.phase = 'racing';
    kart.boost = 1;
    state.position = 3;
    advance(world, tick, scriptedInput({ throttle: true }), 40);
    advance(world, tick, scriptedInput({ throttle: true, right: true, drift: true }), 30);
    advance(world, tick, scriptedInput({ throttle: true, boostHeld: true }), 18);
    arrangeField(world, 2);
    state.position = 3;
    say(state, '', 0);
    return;
  }

  if (name === 'end') {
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

    const finishSpot = track.toWorld(track.startProgress + 30, 0.15);
    kart.x = finishSpot.x;
    kart.y = finishSpot.y;
    kart.heading = Math.atan2(finishSpot.frame.ty, finishSpot.frame.tx);
    kart.progress = track.startProgress + 30;
    kart.lastProgress = kart.progress;
    kart.vx = 0;
    kart.vy = 0;
    kart.speed = 0;
    world.camera.ready = false;
    updateCamera(world.camera, track, kart, 1);
    advance(world, tick, scriptedInput({ throttle: false }), 2);
    return;
  }
}

function setGrid(world) {
  const { kart, track, rivals } = world;
  const start = track.startProgress;
  const playerSlot = track.toWorld(start - 150, 0.3);
  kart.x = playerSlot.x;
  kart.y = playerSlot.y;
  kart.heading = Math.atan2(playerSlot.frame.ty, playerSlot.frame.tx);
  kart.progress = start - 150;
  kart.lastProgress = start - 150;

  rivals.forEach((rival, index) => {
    const row = Math.floor(index / 2) + 1;
    const side = index % 2 === 0 ? -0.42 : 0.42;
    const progress = start - 120 + row * 52 - (index % 2) * 14;
    const slot = track.toWorld(progress, side);
    rival.x = slot.x;
    rival.y = slot.y;
    rival.heading = Math.atan2(slot.frame.ty, slot.frame.tx);
    rival.progress = ((progress % track.totalLength) + track.totalLength) % track.totalLength;
  });
}

function arrangeField(world, rivalsAhead) {
  const { kart, track, rivals } = world;
  rivals.forEach((rival, index) => {
    const gap = index < rivalsAhead
      ? 90 + index * 52
      : -(240 + (index - rivalsAhead) * 90);
    const progress = ((kart.progress + gap) % track.totalLength + track.totalLength) % track.totalLength;
    const slot = track.toWorld(progress, index % 2 === 0 ? -0.3 : 0.3);
    rival.x = slot.x;
    rival.y = slot.y;
    rival.progress = progress;
    rival.heading = Math.atan2(slot.frame.ty, slot.frame.tx);
    rival.lap = kart.lap;
  });
}

function advance(world, tick, input, frameCount) {
  for (let frame = 0; frame < frameCount; frame++) {
    tick(world, input, 1 / 60);
  }
}
