// Keyboard and pointer input. Pointer positions are converted to the fixed 1280x720 logical
// space (the renderer owns the scale/offset and hands it over), clicks are queued so a press
// between frames is never lost, and one-shot keys (tools, apply, end day, pause) are queued as
// named actions the main loop drains once per frame. Held movement keys move the plot cursor.
import { FIELD } from './config.js';

export const ACTION = {
  APPLY: 'apply',
  END_DAY: 'endDay',
  PAUSE: 'pause',
  REFILL: 'refill',
  RESTART: 'restart',
  MUTE: 'mute',
  CONFIRM: 'confirm',
  CYCLE_TOOL: 'cycleTool',
};

const MOVE_KEYS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};
const TOOL_KEYS = { Digit6: 'water', KeyQ: 'water', Digit7: 'harvest', KeyE: 'harvest', Digit8: 'clear', KeyX: 'clear' };

export function createInput(canvas, view) {
  const clicks = [];
  const actions = [];
  const cropPicks = [];
  const moves = [];
  let hover = null;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) * (canvas.width / rect.width);
    const py = (event.clientY - rect.top) * (canvas.height / rect.height);
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  canvas.addEventListener('pointermove', (event) => {
    hover = toLogical(event);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    if (p.x >= 0 && p.x < FIELD.width && p.y >= 0 && p.y < FIELD.height) clicks.push(p);
    event.preventDefault();
  });
  canvas.addEventListener('pointerleave', () => { hover = null; });

  window.addEventListener('keydown', (event) => {
    const move = MOVE_KEYS[event.code];
    if (move) {
      moves.push(move);
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code.startsWith('Digit')) {
      const n = Number.parseInt(event.code.slice(5), 10);
      if (n >= 1 && n <= 5) { cropPicks.push(n - 1); event.preventDefault(); return; }
    }
    if (TOOL_KEYS[event.code]) { actions.push({ type: 'tool', tool: TOOL_KEYS[event.code] }); event.preventDefault(); return; }
    if (event.code === 'Space' || event.code === 'Enter') { actions.push({ type: ACTION.APPLY }); event.preventDefault(); return; }
    if (event.code === 'KeyN') { actions.push({ type: ACTION.END_DAY }); event.preventDefault(); return; }
    if (event.code === 'KeyF') { actions.push({ type: ACTION.REFILL }); event.preventDefault(); return; }
    if (event.code === 'KeyP' || event.code === 'Escape') { actions.push({ type: ACTION.PAUSE }); event.preventDefault(); return; }
    if (event.code === 'KeyR') { actions.push({ type: ACTION.RESTART }); event.preventDefault(); return; }
    if (event.code === 'KeyM') { actions.push({ type: ACTION.MUTE }); event.preventDefault(); return; }
    if (event.code === 'Tab') { actions.push({ type: ACTION.CYCLE_TOOL }); event.preventDefault(); }
  });

  return {
    takeClicks() { const taken = clicks.splice(0, clicks.length); return taken; },
    takeActions() { const taken = actions.splice(0, actions.length); return taken; },
    takeCropPicks() { const taken = cropPicks.splice(0, cropPicks.length); return taken; },
    takeMoves() { const taken = moves.splice(0, moves.length); return taken; },
    hoverPoint() { return hover; },
  };
}
