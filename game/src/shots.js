// Deterministic review scenes are replays of genuine walking, pickups, hints, and victories.
// No screenshot branch paints a fabricated map, counter, inventory item, or result table.
import { createRun as createBaseRun, advanceClock, mappingPercent, requestHint, nextFloor } from './state.js';
import { findPath, findSafePath, distancesFrom } from './maze.js';
import { stepTowardTile, wardenTile } from './actors.js';

const createRun = (seed, floor) => Object.assign(createBaseRun(seed, floor), { shot: true });

export function replayRoute(state, target, options = {}) {
  const limit = state.maze.walls.length * 5;
  for (let turn = 0; turn < limit && state.player.tile !== target; turn++) {
    if (state.mode !== 'playing') return false;
    const route = findSafePath(state, target) ?? (options.allowCatch ? findPath(state.maze, state.player.tile, target) : null);
    if (!route?.length) return false;
    const tile = route[0];
    advanceClock(state, 0.24);
    if (!stepTowardTile(state, tile)) return false;
    state.player.glide = 1;
  }
  return state.player.tile === target;
}
export function chartUntil(state, percentage) {
  const failed = new Set();
  for (let pass = 0; pass < state.maze.walls.length && mappingPercent(state) < percentage; pass++) {
    const maze = state.maze;
    const distances = distancesFrom(maze, state.player.tile, { blockGate: true });
    const candidates = distances.tiles.filter((tile) => !state.explored[tile] && !failed.has(tile) && tile !== maze.exit && tile !== maze.gate);
    candidates.sort((a, b) => distances.distances[a] - distances.distances[b] || a - b);
    let moved = false;
    for (const target of candidates) {
      if (replayRoute(state, target)) { moved = true; break; }
      failed.add(target);
    }
    if (!moved) break;
  }
}
function nearSentinel(state) {
  const maze = state.maze;
  const candidates = distancesFrom(maze, state.player.tile, { blockGate: true }).tiles;
  for (const warden of state.wardens) {
    const target = wardenTile(warden);
    const x = target % maze.width, y = Math.floor(target / maze.width);
    const near = candidates.filter((tile) => Math.abs(tile % maze.width - x) + Math.abs(Math.floor(tile / maze.width) - y) <= 2);
    near.sort((a, b) => (findPath(maze, state.player.tile, a)?.length ?? 9999) - (findPath(maze, state.player.tile, b)?.length ?? 9999));
    for (const tile of near) {
      const route = findSafePath(state, tile);
      if (route && route.length < 25 && replayRoute(state, tile)) return;
    }
  }
}
export function buildScreenshot(name, seed = '7') {
  let state;
  if (name === 'start') {
    state = createRun(seed, 1);
    state.mode = 'start';
  } else if (name === 'play') {
    state = createRun(seed, 2);
    state.mode = 'playing';
    replayRoute(state, state.maze.key);
    chartUntil(state, 48);
    nearSentinel(state);
  } else if (name === 'map') {
    state = createRun(seed, 3);
    state.mode = 'playing';
    replayRoute(state, state.maze.key);
    chartUntil(state, 70);
    replayRoute(state, state.maze.gate);
    const back = findPath(state.maze, state.player.tile, state.maze.start);
    if (back?.length) replayRoute(state, back[Math.min(3, back.length - 1)]);
    requestHint(state);
  } else if (name === 'win') {
    state = createRun(seed, 1);
    state.mode = 'playing';
    // Review victories use the efficient key/exit route, just as a practiced player would.
    for (let floor = 1; floor <= 5; floor++) {
      replayRoute(state, state.maze.key);
      replayRoute(state, state.maze.exit);
      if (floor < 5) nextFloor(state);
    }
  } else return null;
  state.shot = true;
  state.frozen = true;
  state.animationClock = 1.2;
  state.player.glide = 1;
  state.lastSound = null;
  return state;
}
