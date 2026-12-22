const KEYS = {
  up: ["arrowup", "keyw", "w"],
  down: ["arrowdown", "keys", "s"],
  left: ["arrowleft", "keya", "a"],
  right: ["arrowright", "keyd", "d"],
  slide: ["shift", "shiftleft", "shiftright"],
  boost: [" ", "space", "spacebar"],
};

function createRecord() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    slide: false,
    boost: false,
    boostPressed: false,
  };
}

function createInput(target) {
  if (!target || typeof target.addEventListener !== "function") {
    throw new TypeError("target must support addEventListener");
  }

  const held = new Set();
  const input = createRecord();

  function keyName(event) {
    return String(event.code || event.key || "").toLowerCase();
  }

  function isGameKey(key) {
    return Object.values(KEYS).some((keys) => keys.includes(key));
  }

  function onKeyDown(event) {
    const key = keyName(event);
    if (!isGameKey(key)) return;
    held.add(key);
    if (typeof event.preventDefault === "function") event.preventDefault();
  }

  function onKeyUp(event) {
    const key = keyName(event);
    if (!isGameKey(key)) return;
    held.delete(key);
    if (typeof event.preventDefault === "function") event.preventDefault();
  }

  function onBlur() {
    held.clear();
  }

  target.addEventListener("keydown", onKeyDown);
  target.addEventListener("keyup", onKeyUp);
  target.addEventListener("blur", onBlur);

  let wasBoostHeld = false;

  function sample() {
    for (const [action, keys] of Object.entries(KEYS)) {
      input[action] = keys.some((key) => held.has(key));
    }
    input.boostPressed = input.boost && !wasBoostHeld;
    wasBoostHeld = input.boost;
    return input;
  }

  function endFrame() {
    input.boostPressed = false;
  }

  return { input, sample, endFrame };
}

function scriptedInput(overrides = []) {
  const frames = Array.isArray(overrides) ? overrides : [overrides];
  const input = createRecord();
  let frameIndex = 0;
  let wasBoostHeld = false;

  function sample() {
    const frame = frames[frameIndex] || {};
    for (const action of Object.keys(KEYS)) {
      input[action] = frame[action] === true;
    }
    input.boostPressed = input.boost && !wasBoostHeld;
    wasBoostHeld = input.boost;
    return input;
  }

  function endFrame() {
    input.boostPressed = false;
    frameIndex += 1;
  }

  return { input, sample, endFrame };
}

module.exports = { createInput, scriptedInput };
