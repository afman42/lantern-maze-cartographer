// Desktop keyboard and mapped-tile pointer routes, including hold repeat and overlay controls.
import { HOLD_SECONDS, FLOOR_TABLE } from './config.js';
import { findPath } from './maze.js';
import { stepPlayer, stepTowardTile } from './actors.js';
import { loadFloor, restartFloor, nextFloor, requestHint, logEvent } from './state.js';

const KEYS = new Map([
  ['arrowup', [0, -1]], ['w', [0, -1]],
  ['arrowright', [1, 0]], ['d', [1, 0]],
  ['arrowdown', [0, 1]], ['s', [0, 1]],
  ['arrowleft', [-1, 0]], ['a', [-1, 0]],
]);
export function bindInput(canvas, state, audio, getLayout) {
  let held = null;
  let repeat = 0;
  let previousMode = 'playing';
  function release() { held = null; repeat = 0; }
  function wake() {
    if (state.shot) {
      state.shot = false;
      state.frozen = false;
    }
    audio.unlock();
    canvas.focus({ preventScroll: true });
  }
  function chooseSeed() {
    const numeric = Number(state.seed);
    const next = Number.isSafeInteger(numeric) ? String((numeric + 1) >>> 0) : `${state.seed.slice(0, 19)}+1`;
    state.seed = next;
    state.results = [];
    state.totalClock = 0;
    loadFloor(state, 1);
    state.mode = 'start';
    try {
      const url = new URL(location.href);
      url.searchParams.set('seed', state.seed);
      url.searchParams.delete('shot');
      history.replaceState(null, '', url);
    } catch { /* Sandboxed file previews can deny history mutation. */ }
    release();
  }
  function toggleOverlay(mode) {
    if (state.mode === mode) state.mode = previousMode;
    else if (state.mode === 'playing' || state.mode === 'paused' || state.mode === 'help') {
      if (state.mode === 'playing') previousMode = state.mode;
      state.mode = mode;
    }
    state.pointerPath = [];
    release();
  }
  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (KEYS.has(key) || [' ', '.', '?', 'enter', 'escape'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    wake();
    if (key === 'm') {
      state.muted = !state.muted;
      audio.setMuted(state.muted);
      return;
    }
    if (key === 'n') { chooseSeed(); return; }
    if (key === 'r' && state.mode !== 'start') {
      restartFloor(state);
      release();
      return;
    }
    if (state.mode === 'start') {
      if (/^[1-5]$/.test(key)) {
        loadFloor(state, Number(key));
        state.mode = 'start';
        return;
      }
      if (key === '?' || key === '/') { previousMode = 'start'; state.mode = 'help'; return; }
      state.mode = 'playing';
      return;
    }
    if (key === 'escape' && (state.mode === 'help' || state.mode === 'paused')) {
      state.mode = previousMode;
      release();
      return;
    }
    if (key === 'p') { toggleOverlay('paused'); return; }
    if (key === '?' || key === '/') { toggleOverlay('help'); return; }
    if (key === 'enter' && state.mode === 'won') { nextFloor(state); release(); return; }
    if (state.mode !== 'playing') return;
    if (key === 'h') { requestHint(state); return; }
    if (key === ' ' || key === '.') {
      state.pointerPath = [];
      stepPlayer(state, 0, 0);
      return;
    }
    if (KEYS.has(key)) {
      state.pointerPath = [];
      held = key;
      repeat = HOLD_SECONDS;
      stepPlayer(state, ...KEYS.get(key));
    }
  }
  function onKeyUp(event) {
    if (event.key.toLowerCase() === held) release();
  }
  function onPointer(event) {
    wake();
    release();
    const bounds = canvas.getBoundingClientRect();
    const layout = getLayout();
    const x = (event.clientX - bounds.left) * layout.width / bounds.width;
    const y = (event.clientY - bounds.top) * layout.height / bounds.height;
    if (state.mode === 'start') {
      for (const button of layout.floorButtons) {
        if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
          loadFloor(state, button.floor);
          state.mode = 'start';
          return;
        }
      }
      state.mode = 'playing';
      return;
    }
    if (state.mode === 'won') { nextFloor(state); return; }
    if (state.mode === 'help' || state.mode === 'paused') { state.mode = previousMode; return; }
    if (state.mode !== 'playing') return;
    const tx = Math.floor((x - layout.boardX) / layout.tile);
    const ty = Math.floor((y - layout.boardY) / layout.tile);
    if (tx < 0 || ty < 0 || tx >= state.maze.width || ty >= state.maze.height) return;
    const tile = ty * state.maze.width + tx;
    if (!state.explored[tile] || state.maze.walls[tile]) return;
    const path = findPath(state.maze, state.player.tile, tile, {
      blockGate: !state.hasKey, known: state.explored,
    });
    state.pointerPath = path ?? [];
    if (!path) logEvent(state, 'No mapped route. Walk farther to chart a path.');
    repeat = 0;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => {
    release();
    if (state.mode === 'playing' && !state.shot) {
      previousMode = 'playing';
      state.mode = 'paused';
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.mode === 'playing' && !state.shot) {
      previousMode = 'playing';
      state.mode = 'paused';
      release();
    }
  });
  canvas.addEventListener('pointerdown', onPointer);
  return {
    update(delta) {
      if (state.mode !== 'playing' || state.frozen) return;
      repeat -= delta;
      if (repeat > 0) return;
      repeat = HOLD_SECONDS;
      if (held) stepPlayer(state, ...KEYS.get(held));
      else if (state.pointerPath.length) {
        const target = state.pointerPath.shift();
        if (!stepTowardTile(state, target)) state.pointerPath = [];
      }
    },
    release,
  };
}
