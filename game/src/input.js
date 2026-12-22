// Keyboard bindings for the racer.

const leftKeys = ['ArrowLeft', 'KeyA'];
const rightKeys = ['ArrowRight', 'KeyD'];
const forwardKeys = ['ArrowUp', 'KeyW'];
const reverseKeys = ['ArrowDown', 'KeyS'];
const slideKeys = ['ShiftLeft', 'ShiftRight'];
const boostKeys = ['Space'];
const browsingKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

export function createInput(target) {
  const keysDown = new Set();
  const state = {
    left: false,
    right: false,
    throttle: false,
    brake: false,
    drift: false,
    boostHeld: false,
    anyPressed: false,
    pressed: new Set(),
  };

  target.addEventListener('keydown', (event) => {
    if (event.repeat) return;

    keysDown.add(event.code);
    state.pressed.add(event.code);

    if (browsingKeys.includes(event.code)) {
      event.preventDefault();
    }
  });

  target.addEventListener('keyup', (event) => {
    keysDown.delete(event.code);
  });

  target.addEventListener('blur', () => {
    keysDown.clear();
  });

  return {
    input: state,
    sample() {
      state.left = leftKeys.some((code) => keysDown.has(code));
      state.right = rightKeys.some((code) => keysDown.has(code));
      state.throttle = forwardKeys.some((code) => keysDown.has(code));
      state.brake = reverseKeys.some((code) => keysDown.has(code));
      state.drift = slideKeys.some((code) => keysDown.has(code));
      state.boostHeld = boostKeys.some((code) => keysDown.has(code));
      state.anyPressed = state.pressed.size > 0;
      return state;
    },
    endFrame() {
      state.pressed.clear();
    },
  };
}

// Fixed controls used while rendering deterministic screenshot sequences.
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
