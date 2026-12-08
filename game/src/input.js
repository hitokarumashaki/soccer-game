// Input: keyboard (WASD/arrows move, Space pass, K shoot, Shift sprint, P pause,
// Enter confirm) and mouse (click the pitch to pass toward that spot).
// Edge-triggered actions (pass, shoot, pause, confirm) are set on keydown and must be
// consumed once per step, so a held key never fires twice.
export const ACTION_PASS = 'pass';
export const ACTION_SHOOT = 'shoot';
export const ACTION_PAUSE = 'pause';
export const ACTION_CONFIRM = 'confirm';

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  let clickPoint = null;
  let clickPass = false;

  function onKeyDown(event) {
    if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    down.add(event.code);
    if (event.code === 'Space' || event.code === 'KeyJ') pressed.add(ACTION_PASS);
    if (event.code === 'KeyK' || event.code === 'KeyX') pressed.add(ACTION_SHOOT);
    if (event.code === 'KeyP' || event.code === 'Escape') pressed.add(ACTION_PAUSE);
    if (event.code === 'Enter') pressed.add(ACTION_CONFIRM);
  }
  function onKeyUp(event) {
    down.delete(event.code);
  }
  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    clickPoint = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
    clickPass = true;
  }
  function onBlur() {
    down.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);

  // Movement axes from the keys held this frame, normalised to length 1.
  function axes() {
    let x = 0;
    let y = 0;
    for (const code of down) {
      const d = MOVE_KEYS[code];
      if (d) {
        x += d[0];
        y += d[1];
      }
    }
    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }
  function sprinting() {
    return down.has('ShiftLeft') || down.has('ShiftRight');
  }
  // Take one edge-triggered action, true only the first time it is asked for.
  function take(action) {
    if (pressed.has(action)) {
      pressed.delete(action);
      return true;
    }
    return false;
  }
  // Take the mouse-pass request and the point it was aimed at.
  function takeClickPass() {
    if (!clickPass) return null;
    clickPass = false;
    return clickPoint;
  }
  function anyKey() {
    return pressed.size > 0 || down.size > 0;
  }
  return { axes, sprinting, take, takeClickPass, anyKey };
}
