import { RACE, TUNING } from "./config.js";

const LAP_COUNT = RACE.laps ?? 3;
const GRID_SIZE = 8;
const COUNTDOWN_SECONDS = 3;

function positiveDelta(seconds) {
  return Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
}

function boostRate(...rates) {
  return rates.find((rate) => Number.isFinite(rate) && rate >= 0) ?? 0;
}

export function createState() {
  return {
    lap: 1,
    totalLaps: LAP_COUNT,
    position: GRID_SIZE,
    elapsed: 0,
    lapTime: 0,
    bestLap: null,
    boost: 1,
    message: "",
    phase: "title",
    countdown: COUNTDOWN_SECONDS,
    lapStartedAt: 0,
  };
}

export function startRace(state) {
  Object.assign(state, createState(), {
    phase: "countdown",
    message: "Get ready!",
  });
  return state;
}

export function tickCountdown(state, seconds) {
  if (state.phase !== "countdown") return state;

  state.countdown = Math.max(0, state.countdown - positiveDelta(seconds));
  if (state.countdown === 0) {
    state.phase = "racing";
    state.message = "Go!";
    state.lapStartedAt = state.elapsed;
  }
  return state;
}

export function tickClock(state, seconds, boosting = false) {
  if (state.phase !== "racing") return state;

  const delta = positiveDelta(seconds);
  state.elapsed += delta;
  state.lapTime = state.elapsed - state.lapStartedAt;

  const chargeRate = boostRate(TUNING.boostChargeRate, TUNING.boostCharge);
  const spendRate = boostRate(TUNING.boostSpendRate, TUNING.boostSpend);
  state.boost = Math.min(
    1,
    Math.max(0, state.boost + delta * (boosting ? -spendRate : chargeRate)),
  );
  return state;
}

export function completeLap(state) {
  if (state.phase !== "racing") return state;

  state.bestLap =
    state.bestLap === null
      ? state.lapTime
      : Math.min(state.bestLap, state.lapTime);

  if (state.lap >= state.totalLaps) {
    finish(state);
    return state;
  }

  state.lap += 1;
  state.lapStartedAt = state.elapsed;
  state.lapTime = 0;
  state.message = `Lap ${state.lap}`;
  return state;
}

export function finish(state) {
  state.phase = "finished";
  state.message = `Finished ${reportPlacing(state)}`;
  return state;
}

export function setPosition(state, position) {
  if (!Number.isFinite(position)) return state;
  state.position = Math.min(GRID_SIZE, Math.max(1, Math.trunc(position)));
  return state;
}

export function reportPlacing(state) {
  const place = Math.min(GRID_SIZE, Math.max(1, Math.trunc(state.position)));
  const suffix =
    place % 100 >= 11 && place % 100 <= 13
      ? "th"
      : ({ 1: "st", 2: "nd", 3: "rd" }[place % 10] ?? "th");
  return `${place}${suffix}`;
}

export function sayMessage(state, message) {
  state.message = String(message);
  return state;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--.---";
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds - minutes * 60;
  return `${String(minutes).padStart(2, "0")}:${remaining
    .toFixed(3)
    .padStart(6, "0")}`;
}
