// Owns run statistics, real explored/visible tiles, objectives, hints, and result records.
import { BEST_KEY, MAX_HINTS, clamp } from './config.js';
import { generateMaze, coordinates, findPath } from './maze.js';

export function readBest() {
  try { return Number(globalThis.localStorage?.getItem(BEST_KEY)) || 0; }
  catch { return 0; }
}
export function createRun(seed = '7', floor = 1) {
  const state = {
    seed: String(seed).slice(0, 24), floor, results: [], best: readBest(),
    mode: 'start', muted: false, shot: false, frozen: false,
    pointerPath: [], logs: [], hintPath: [], hintUntil: 0,
    totalClock: 0, animationClock: 0, lastSound: null,
  };
  loadFloor(state, floor);
  return state;
}
export function logEvent(state, message, kind = 'normal') {
  state.logs.unshift({ message, kind, at: state.elapsed });
  state.logs.length = Math.min(state.logs.length, 4);
}
export function loadFloor(state, floor) {
  const maze = generateMaze(state.seed, floor);
  Object.assign(state, {
    floor, maze, mode: 'playing', elapsed: 0, steps: 0, waits: 0,
    catches: 0, trapHits: 0, gems: 0, hasKey: false, gateOpen: false,
    hints: MAX_HINTS, hintPath: [], hintUntil: 0, hintCost: 0,
    oil: 1, explored: new Uint8Array(maze.walls.length),
    visible: new Uint8Array(maze.walls.length), mappedCount: 0,
    gemTiles: new Set(maze.gems), oilTiles: new Set(maze.oils),
    sprungTraps: new Set(), pointerPath: [], logs: [],
    wardens: maze.wardens.map((warden) => ({ ...warden, route: [...warden.route] })),
    player: { tile: maze.start, previous: maze.start, glide: 1 },
  });
  logEvent(state, `Entered ${maze.name}.`, 'gold');
  logEvent(state, 'Find the brass key. The portal is sealed.');
  exploreAroundPlayer(state);
}
export function restartFloor(state) {
  loadFloor(state, state.floor);
  logEvent(state, 'Floor restarted. Your previous floors are safe.');
}
export function lanternRadius(state) {
  return 3.1 + state.oil * 3.2;
}
function lineVisible(maze, origin, destination) {
  let [x, y] = coordinates(maze, origin);
  const [tx, ty] = coordinates(maze, destination);
  const dx = Math.abs(tx - x), dy = Math.abs(ty - y);
  const sx = x < tx ? 1 : -1, sy = y < ty ? 1 : -1;
  let error = dx - dy;
  while (x !== tx || y !== ty) {
    const twice = 2 * error;
    if (twice > -dy) { error -= dy; x += sx; }
    if (twice < dx) { error += dx; y += sy; }
    if (x === tx && y === ty) return true;
    if (maze.walls[y * maze.width + x]) return false;
  }
  return true;
}
export function exploreAroundPlayer(state) {
  const maze = state.maze;
  const [px, py] = coordinates(maze, state.player.tile);
  const radius = lanternRadius(state);
  state.visible.fill(0);
  for (let y = Math.max(0, Math.floor(py - radius)); y <= Math.min(maze.height - 1, Math.ceil(py + radius)); y++) {
    for (let x = Math.max(0, Math.floor(px - radius)); x <= Math.min(maze.width - 1, Math.ceil(px + radius)); x++) {
      const tile = y * maze.width + x;
      if (Math.hypot(x - px, y - py) > radius || !lineVisible(maze, state.player.tile, tile)) continue;
      state.visible[tile] = 1;
      if (!state.explored[tile]) {
        state.explored[tile] = 1;
        if (!maze.walls[tile]) state.mappedCount++;
      }
    }
  }
}
export function mappingPercent(state) {
  return Math.min(100, Math.round(100 * state.mappedCount / state.maze.walkable));
}
export function currentObjective(state) {
  if (!state.hasKey) return { tile: state.maze.key, title: 'Find the brass key', detail: 'Search the distant corridors.', symbol: '01' };
  if (!state.gateOpen) return { tile: state.maze.gate, title: 'Unlock the gate', detail: 'Walk into the brass bars.', symbol: '02' };
  return { tile: state.maze.exit, title: 'Reach the portal', detail: 'Step into the cyan ring.', symbol: '03' };
}
export function requestHint(state) {
  if (state.mode !== 'playing' || !state.hints) return false;
  const objective = currentObjective(state);
  state.hintPath = findPath(state.maze, state.player.tile, objective.tile, { blockGate: !state.hasKey }) ?? [];
  state.hints--;
  state.hintCost += 80;
  state.hintUntil = state.totalClock + 5;
  logEvent(state, 'Atlas hint: follow the gold thread. −80 score.', 'gold');
  return true;
}
export function scoreFloor(state) {
  const timeBonus = Math.round(500 * clamp(1 - state.elapsed / (state.maze.parSeconds * 2), 0, 1));
  return Math.max(0, state.gems * 100 + mappingPercent(state) * 10 + timeBonus - state.hintCost);
}
export function starRating(state) {
  const ratio = Math.max(state.steps / state.maze.parSteps, state.elapsed / state.maze.parSeconds);
  return ratio <= 1.35 && state.catches === 0 ? 3 : ratio <= 2.5 ? 2 : 1;
}
export function completeFloor(state) {
  if (state.mode !== 'playing') return;
  const result = {
    floor: state.floor, name: state.maze.name, time: state.elapsed,
    steps: state.steps, mapped: mappingPercent(state), gems: state.gems,
    catches: state.catches, stars: starRating(state), score: scoreFloor(state),
    parSteps: state.maze.parSteps, parTime: state.maze.parSeconds,
  };
  state.results = state.results.filter((entry) => entry.floor !== state.floor);
  state.results.push(result);
  state.pointerPath = [];
  state.mode = state.floor === 5 ? 'final' : 'won';
  state.lastSound = 'win';
  logEvent(state, `Floor ${state.floor} charted. The way below is open.`, 'cyan');
  if (state.mode === 'final') {
    const total = totalResults(state);
    if (total.score > state.best) {
      state.best = total.score;
      if (!state.shot) {
        try { globalThis.localStorage?.setItem(BEST_KEY, String(state.best)); }
        catch { /* Private browser storage may be unavailable; the run still finishes. */ }
      }
    }
  }
}
export function totalResults(state) {
  const count = Math.max(1, state.results.length);
  const sum = (key) => state.results.reduce((value, row) => value + row[key], 0);
  return { time: sum('time'), steps: sum('steps'), mapped: Math.round(sum('mapped') / count),
    gems: sum('gems'), catches: sum('catches'), score: sum('score'), stars: Math.round(sum('stars') / count) };
}
export function nextFloor(state) {
  if (state.mode === 'won') loadFloor(state, state.floor + 1);
}
export function advanceClock(state, delta) {
  if (state.mode !== 'playing' || state.frozen) return;
  state.elapsed += delta;
  state.totalClock += delta;
  state.oil = Math.max(0, state.oil - delta / 210);
  exploreAroundPlayer(state);
}
