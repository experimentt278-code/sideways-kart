// SIDEWAYS - the race state: laps, position, time, boost and the message line.
//
// This module holds the numbers the HUD reads and the rules that change them. It knows nothing
// about drawing or input; main.js owns the loop and calls in here.

import { RACE, TUNING } from './config.js';

export function createRaceState() {
  return {
    phase: 'title', // title | countdown | racing | finished
    lap: 1,
    laps: RACE.laps,
    position: RACE.fieldSize,
    fieldSize: RACE.fieldSize,
    elapsed: 0,
    lapTime: 0,
    bestLap: null,
    lastLap: null,
    lapTimes: [],
    boost: 0,
    drifting: false,
    countdown: RACE.countdownSeconds,
    message: 'Press a key to race',
    messageTimer: 0,
    placing: null,
    finishTime: null,
  };
}

export function startRace(state) {
  state.phase = 'countdown';
  state.lap = 1;
  state.position = RACE.fieldSize;
  state.elapsed = 0;
  state.lapTime = 0;
  state.bestLap = null;
  state.lastLap = null;
  state.lapTimes = [];
  state.boost = 0;
  state.drifting = false;
  state.countdown = RACE.countdownSeconds;
  state.placing = null;
  state.finishTime = null;
  say(state, 'Ready', RACE.countdownSeconds);
}

/** The countdown ticks down; at zero the race is live. Returns true on the frame it goes green. */
export function tickCountdown(state, dt) {
  if (state.phase !== 'countdown') return false;
  state.countdown -= dt;
  if (state.countdown > 0) {
    const whole = Math.ceil(state.countdown);
    if (state.message !== String(whole)) say(state, String(whole), 1);
    return false;
  }
  state.phase = 'racing';
  say(state, 'Go!', 1);
  return true;
}

export function tickClock(state, dt) {
  if (state.phase !== 'racing') return;
  state.elapsed += dt;
  state.lapTime += dt;
}

/** One lap done: bank the time, count the lap, and either race on or finish. Returns 'lap' | 'finish'. */
export function completeLap(state) {
  if (state.phase !== 'racing') return null;
  state.lastLap = state.lapTime;
  state.lapTimes.push(state.lapTime);
  if (state.bestLap === null || state.lapTime < state.bestLap) state.bestLap = state.lapTime;
  state.lapTime = 0;
  if (state.lap >= state.laps) {
    finishRace(state);
    return 'finish';
  }
  state.lap += 1;
  say(state, `Lap ${state.lap} of ${state.laps}`, RACE.lapMessageSeconds);
  return 'lap';
}

export function finishRace(state) {
  state.phase = 'finished';
  state.finishTime = state.elapsed;
  state.placing = state.position;
  say(state, placingLine(state.placing, state.fieldSize), 0);
}

export function setPosition(state, place) {
  state.position = Math.max(1, Math.min(state.fieldSize, place));
}

/** Where a place lands: the podium gets its own words, everything else gets the number. */
export function placingLine(place, fieldSize) {
  if (place === 1) return 'First across the line';
  if (place === 2) return 'Second';
  if (place === 3) return 'Third';
  if (place <= Math.ceil(fieldSize / 2)) return `Finished ${place} of ${fieldSize}`;
  return `Finished ${place} of ${fieldSize}`;
}

export function say(state, text, seconds) {
  state.message = text;
  state.messageTimer = seconds;
}

export function tickMessage(state, dt) {
  if (state.messageTimer > 0) {
    state.messageTimer -= dt;
    if (state.messageTimer <= 0 && state.phase === 'racing') state.message = '';
  }
}

export function addBoost(state, dt, charging) {
  if (charging) state.boost = Math.min(1, state.boost + TUNING.boostChargePerSecond * dt);
  return state.boost;
}

export function spendBoost(state, dt) {
  if (state.boost < TUNING.boostMinToFire) return false;
  state.boost = Math.max(0, state.boost - TUNING.boostSpendPerSecond * dt);
  return true;
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
