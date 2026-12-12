// Boots the atlas, coordinates fixed logical layout and smooth animation, and exposes readiness.
import { TITLE, MOVE_SECONDS, clamp } from './config.js';
import { createRun, advanceClock } from './state.js';
import { renderGame, getLayout } from './render.js';
import { bindInput } from './input.js';
import { createAudio } from './audio.js';
import { buildScreenshot } from './shots.js';

const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d', { alpha: false });
const params = new URLSearchParams(location.search);
const seed = params.get('seed') || '7';
const shot = params.get('shot');
const state = buildScreenshot(shot, seed) || createRun(seed);
if (!shot || !['start', 'play', 'map', 'win'].includes(shot)) state.mode = 'start';
const width = 1280, height = 480;
let layout = getLayout(width, height, state.maze);
let previous = performance.now();
let resolution = 0;
const audio = createAudio();
const input = bindInput(canvas, state, audio, () => layout);
document.title = TITLE;

function resize() {
  const ratio = clamp(globalThis.devicePixelRatio || 1, 1, 2);
  if (resolution === ratio && canvas.width === width * ratio) return;
  resolution = ratio;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.imageSmoothingEnabled = true;
}
function frame(now) {
  const delta = Math.min(0.05, Math.max(0, (now - previous) / 1000));
  previous = now;
  resize();
  if (!state.frozen) {
    advanceClock(state, delta);
    if (state.mode === 'playing') state.animationClock += delta;
    state.player.glide = Math.min(1, state.player.glide + delta / MOVE_SECONDS);
    input.update(delta);
    if (state.lastSound) {
      audio.play(state.lastSound);
      state.lastSound = null;
    }
  }
  layout = renderGame(context, state, width, height);
  requestAnimationFrame(frame);
}
resize();
layout = renderGame(context, state, width, height);
canvas.setAttribute('aria-label', `${TITLE}. Arrow keys or WASD to walk. H hint, P pause, question mark help.`);
// Read-only reference for browser QA; these are the same objects used by real keyboard input.
Object.defineProperty(globalThis, 'lanternGame', { value: { state, get layout() { return layout; } }, writable: false });
document.documentElement.dataset.ready = 'true';
requestAnimationFrame(frame);
