export function createInput(canvas) {
  const keys = new Set();
  const justPressed = new Set();
  const state = {
    keys,
    justPressed,
    mouseDown: false,
    pointerLocked: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
    wheelDelta: 0,
    isDown(code) {
      return keys.has(code);
    },
    consumePress(code) {
      if (justPressed.has(code)) {
        justPressed.delete(code);
        return true;
      }
      return false;
    },
    endFrame() {
      justPressed.clear();
      state.lookDeltaX = 0;
      state.lookDeltaY = 0;
      state.wheelDelta = 0;
    },
  };

  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    if (!keys.has(e.code)) justPressed.add(e.code);
    keys.add(e.code);
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
    justPressed.clear();
    state.mouseDown = false;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) state.mouseDown = true;
  });

  window.addEventListener('mouseup', () => {
    state.mouseDown = false;
  });

  window.addEventListener('mousemove', (e) => {
    if (state.mouseDown || document.pointerLockElement === canvas) {
      state.lookDeltaX += e.movementX || 0;
      state.lookDeltaY += e.movementY || 0;
    }
  });

  canvas.addEventListener('wheel', (e) => {
    state.wheelDelta += e.deltaY;
  }, { passive: true });

  document.addEventListener('pointerlockchange', () => {
    state.pointerLocked = document.pointerLockElement === canvas;
  });

  return state;
}
