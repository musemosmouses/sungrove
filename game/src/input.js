// Mouse and keyboard input, with no drawing in it: the caller asks what the
// player did (a click at a canvas point, a tool key, sleep, mute) and decides
// what it means. Coordinates are converted from the page into the fixed
// 1280x720 logical field, so the game plays the same at any window size.
export const ACTION_CONFIRM = 1;
export const ACTION_SLEEP = 2;
export const ACTION_MUTE = 4;

export function createInput(canvas) {
  const clicks = [];
  const keys = [];
  const pressed = new Set();
  let mouse = { x: -1, y: -1, inside: false };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const point = toLogical(event);
    mouse = { x: point.x, y: point.y, inside: true };
  });

  canvas.addEventListener('mouseleave', () => {
    mouse = { x: -1, y: -1, inside: false };
  });

  canvas.addEventListener('mousedown', (event) => {
    const point = toLogical(event);
    clicks.push({ x: point.x, y: point.y, button: event.button });
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    pressed.add(event.key.toLowerCase());
    keys.push(event.key.toLowerCase());
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(event.key.toLowerCase())) {
      event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    pressed.delete(event.key.toLowerCase());
  });

  // The clicks since the last call, oldest first; the queue is drained.
  function takeClicks() {
    const taken = clicks.slice();
    clicks.length = 0;
    return taken;
  }

  // The keys pressed since the last call, oldest first; the queue is drained.
  function takeKeys() {
    const taken = keys.slice();
    keys.length = 0;
    return taken;
  }

  function mousePosition() {
    return mouse;
  }

  function isDown(key) {
    return pressed.has(key);
  }

  return { takeClicks, takeKeys, mousePosition, isDown };
}
