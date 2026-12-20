// Keyboard and mouse. main.js decides what each event means.

const DRAG_THRESHOLD = 5;
const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ControlLeft', 'ControlRight'];
const TURN_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
const HELD_KEYS = [...MOVE_KEYS, ...TURN_KEYS, 'ShiftLeft', 'ShiftRight'];

export function createInput(canvas, actions) {
  const keys = new Set();
  let cursor = null;
  let press = null;

  const commands = {
    KeyP: actions.togglePause,
    KeyO: actions.toggleOrbits,
    KeyL: actions.toggleHeadlight,
    KeyH: actions.toggleHelp,
    Escape: actions.escape,
  };

  // event.code is the physical key, independent of layout.
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.altKey) return;
    // Ctrl moves down; other Ctrl shortcuts stay with the browser.
    if (event.ctrlKey && !HELD_KEYS.includes(event.code)) return;
    // Block button presses, slider moves and Ctrl+S style dialogs.
    if (event.ctrlKey || event.code === 'Space' || TURN_KEYS.includes(event.code)) {
      event.preventDefault();
    }
    if (HELD_KEYS.includes(event.code)) {
      keys.add(event.code);
      if (MOVE_KEYS.includes(event.code)) actions.move();
    }
    if (!event.repeat) commands[event.code]?.();
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') event.preventDefault();
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => keys.clear());
  // Ctrl+W closes the tab and cannot be blocked, only confirmed.
  window.addEventListener('beforeunload', (event) => {
    if (!keys.has('ControlLeft') && !keys.has('ControlRight')) return;
    event.preventDefault();
    event.returnValue = '';
  });

  const position = (event) => {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    const start = position(event);
    press = { start, last: start, dragging: false };
  });

  canvas.addEventListener('pointermove', (event) => {
    cursor = position(event);
    if (!press) return;
    if (Math.hypot(cursor.x - press.start.x, cursor.y - press.start.y) >= DRAG_THRESHOLD) {
      press.dragging = true;
      canvas.classList.add('dragging');
    }
    if (press.dragging) {
      actions.drag(cursor.x - press.last.x, cursor.y - press.last.y);
      press.last = cursor;
    }
  });

  const release = () => {
    press = null;
    canvas.classList.remove('dragging');
  };
  canvas.addEventListener('pointerup', (event) => {
    if (event.button !== 0 || !press) return;
    if (!press.dragging) actions.click(position(event));
    release();
  });
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => { cursor = null; });

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    // Some browsers report lines instead of pixels.
    const pixels = event.deltaMode === 1 ? event.deltaY * 33 : event.deltaY;
    actions.scroll(Math.max(-3, Math.min(3, -pixels / 100)));
  }, { passive: false });

  return {
    keys,
    hoverPosition: () => (press?.dragging ? null : cursor),
  };
}
