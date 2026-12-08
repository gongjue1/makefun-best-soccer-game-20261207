// Keyboard + mouse input. Produces one plain object per frame for the
// world: movement, sprint, edge-triggered pass/shoot/start/restart, and the
// mouse aim used for shooting. Canvas coordinates are translated to pitch
// coordinates for the aim.
import { PITCH } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    mx: 0, my: 0, sprint: false,
    passPressed: false, shootPressed: false,
    startPressed: false, restartPressed: false,
    aimY: null, mouseX: 0, mouseY: 0,
  };
  let shootQueued = false;

  function key(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }
  window.addEventListener('keydown', (e) => {
    const k = key(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ') state.passPressed = true;
    if (k === 'x' || k === 'X') state.shootPressed = true;
    if (k === 'Enter') state.startPressed = true;
    if (k === 'r' || k === 'R') state.restartPressed = true;
  });
  window.addEventListener('keyup', (e) => keys.delete(key(e)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    state.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    state.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) shootQueued = true;
  });

  return {
    state,
    // Read the frame's input and clear the edge-triggered flags.
    poll() {
      const left = keys.has('a') || keys.has('ArrowLeft');
      const right = keys.has('d') || keys.has('ArrowRight');
      const up = keys.has('w') || keys.has('ArrowUp');
      const down = keys.has('s') || keys.has('ArrowDown');
      state.mx = (right ? 1 : 0) - (left ? 1 : 0);
      state.my = (down ? 1 : 0) - (up ? 1 : 0);
      state.sprint = keys.has('Shift');
      // Aim inside the goal mouth when shooting with the mouse.
      state.aimY = state.mouseY >= PITCH.y && state.mouseY <= PITCH.y + PITCH.h ? state.mouseY : null;
      if (shootQueued) { state.shootPressed = true; shootQueued = false; }
      const out = { ...state };
      state.passPressed = false;
      state.shootPressed = false;
      state.startPressed = false;
      state.restartPressed = false;
      return out;
    },
  };
}
