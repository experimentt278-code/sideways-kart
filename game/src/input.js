// SIDEWAYS - the keyboard.
//
// Arrows or WASD to drive, Shift to hold a slide, Space to spend the boost. The input object is a
// plain record of what is held down this frame, which is all kart.js needs.

const LEFT = ['ArrowLeft', 'KeyA'];
const RIGHT = ['ArrowRight', 'KeyD'];
const THROTTLE = ['ArrowUp', 'KeyW'];
const BRAKE = ['ArrowDown', 'KeyS'];
const DRIFT = ['ShiftLeft', 'ShiftRight'];
const BOOST = ['Space'];

export function createInput(target) {
  const held = new Set();
  const input = {
    left: false,
    right: false,
    throttle: false,
    brake: false,
    drift: false,
    boostHeld: false,
    anyPressed: false,
    pressed: new Set(),
  };

  const down = (event) => {
    if (event.repeat) return;
    held.add(event.code);
    input.pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  };
  const up = (event) => {
    held.delete(event.code);
  };

  target.addEventListener('keydown', down);
  target.addEventListener('keyup', up);
  target.addEventListener('blur', () => held.clear());

  return {
    input,
    sample() {
      input.left = LEFT.some((k) => held.has(k));
      input.right = RIGHT.some((k) => held.has(k));
      input.throttle = THROTTLE.some((k) => held.has(k));
      input.brake = BRAKE.some((k) => held.has(k));
      input.drift = DRIFT.some((k) => held.has(k));
      input.boostHeld = BOOST.some((k) => held.has(k));
      input.anyPressed = input.pressed.size > 0;
      return input;
    },
    endFrame() {
      input.pressed.clear();
    },
  };
}

/** A fixed input, for the deterministic screenshot frames. */
export function scriptedInput(overrides) {
  return {
    left: false,
    right: false,
    throttle: true,
    brake: false,
    drift: false,
    boostHeld: false,
    anyPressed: false,
    pressed: new Set(),
    ...overrides,
  };
}
