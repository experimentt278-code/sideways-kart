import { RACE, TUNING } from './config.js';

export function createRaceState() {
  return {
    phase: 'title',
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
  state.laps = RACE.laps;
  state.position = RACE.fieldSize;
  state.fieldSize = RACE.fieldSize;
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

export function tickCountdown(state, dt) {
  if (state.phase !== 'countdown') return false;
  state.countdown -= dt;
  if (state.countdown > 0) {
    const remaining = String(Math.ceil(state.countdown));
    if (state.message !== remaining) say(state, remaining, 1);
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

export function completeLap(state) {
  if (state.phase !== 'racing') return null;

  state.lastLap = state.lapTime;
  state.lapTimes.push(state.lastLap);
  if (state.bestLap === null || state.lastLap < state.bestLap) {
    state.bestLap = state.lastLap;
  }
  state.lapTime = 0;

  if (state.lap === state.laps) {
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
  state.position = Math.max(1, Math.min(state.fieldSize, Math.trunc(place)));
}

export function placingLine(place, fieldSize) {
  if (place === 1) return 'First across the line';
  if (place === 2) return 'Second';
  if (place === 3) return 'Third';
  return `Finished ${place} of ${fieldSize}`;
}

export function say(state, text, seconds) {
  state.message = text;
  state.messageTimer = seconds;
}

export function tickMessage(state, dt) {
  if (state.messageTimer <= 0) return;
  state.messageTimer -= dt;
  if (state.messageTimer <= 0 && state.phase === 'racing') state.message = '';
}

export function addBoost(state, dt, charging) {
  if (charging) {
    state.boost = Math.min(1, Math.max(0, state.boost + TUNING.boostChargePerSecond * dt));
  }
  return state.boost;
}

export function spendBoost(state, dt) {
  if (state.boost < TUNING.boostMinToFire) return false;
  state.boost = Math.max(0, state.boost - TUNING.boostSpendPerSecond * dt);
  return true;
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined) return '--:--.--';
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds - minutes * 60;
  return `${minutes}:${remainder.toFixed(2).padStart(5, '0')}`;
}
