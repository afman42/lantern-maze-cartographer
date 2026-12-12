// Carves seeded looped mazes and places reachable objectives, hazards, and patrol routes.
// All navigation (including clicks and screenshot replays) uses the same tile graph.
import { FLOOR_TABLE, DIRECTIONS } from './config.js';
import { createRandom, hashSeed } from './random.js';

export function coordinates(maze, tile) {
  return [tile % maze.width, Math.floor(tile / maze.width)];
}
export function adjacentTiles(maze, tile) {
  const [x, y] = coordinates(maze, tile);
  return DIRECTIONS.map(([dx, dy]) => [x + dx, y + dy])
    .filter(([nx, ny]) => nx >= 0 && nx < maze.width && ny >= 0 && ny < maze.height)
    .map(([nx, ny]) => ny * maze.width + nx);
}
export function canTraverse(maze, from, to, options = {}) {
  if (!adjacentTiles(maze, from).includes(to) || maze.walls[to]) return false;
  if (options.blockGate && to === maze.gate) return false;
  if (options.known && !options.known[to]) return false;
  const secret = maze.shortcut;
  if (secret?.opened) {
    if (to === secret.tile && from !== secret.from) return false;
    if (from === secret.tile && to !== secret.to) return false;
  }
  return true;
}
export function distancesFrom(maze, start, options = {}) {
  const distances = new Int32Array(maze.walls.length).fill(-1);
  const parents = new Int32Array(maze.walls.length).fill(-1);
  const queue = [start];
  distances[start] = 0;
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const tile = queue[cursor];
    for (const next of adjacentTiles(maze, tile)) {
      if (distances[next] !== -1 || !canTraverse(maze, tile, next, options)) continue;
      distances[next] = distances[tile] + 1;
      parents[next] = tile;
      queue.push(next);
    }
  }
  return { distances, parents, tiles: queue };
}
export function findPath(maze, start, target, options = {}) {
  if (start === target) return [];
  const { distances, parents } = distancesFrom(maze, start, options);
  if (distances[target] < 0) return null;
  const path = [];
  for (let tile = target; tile !== start; tile = parents[tile]) path.push(tile);
  return path.reverse();
}

function carvePassages(maze, random) {
  const { width, height, walls } = maze;
  const stack = [maze.start];
  walls[maze.start] = 0;
  while (stack.length) {
    const tile = stack[stack.length - 1];
    const [x, y] = coordinates(maze, tile);
    const choices = random.shuffle(DIRECTIONS.slice()).filter(([dx, dy]) => {
      const nx = x + dx * 2, ny = y + dy * 2;
      return nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && walls[ny * width + nx];
    });
    if (!choices.length) {
      stack.pop();
      continue;
    }
    const [dx, dy] = choices[0];
    const next = tile + dx * 2 + dy * width * 2;
    walls[tile + dx + dy * width] = 0;
    walls[next] = 0;
    stack.push(next);
  }
}
function shortcutCandidates(maze) {
  const candidates = [];
  for (let y = 1; y < maze.height - 1; y++) {
    for (let x = 1; x < maze.width - 1; x++) {
      const tile = y * maze.width + x;
      if (!maze.walls[tile]) continue;
      for (const offset of [1, maze.width]) {
        const a = tile - offset, b = tile + offset;
        const side = offset === 1 ? maze.width : 1;
        if (!maze.walls[a] && !maze.walls[b] && maze.walls[tile - side] && maze.walls[tile + side]) {
          candidates.push({ tile, from: a, to: b, opened: false });
        }
      }
    }
  }
  return candidates;
}
function addLoops(maze, random, floor) {
  let opened = 0;
  for (const candidate of random.shuffle(shortcutCandidates(maze))) {
    const detour = findPath(maze, candidate.from, candidate.to);
    if (detour?.length >= 8) {
      maze.walls[candidate.tile] = 0;
      opened++;
      if (opened >= floor + 2) break;
    }
  }
  return opened;
}
function placeObjectives(maze, random) {
  const { distances, tiles } = distancesFrom(maze, maze.start);
  const leaves = tiles.filter((tile) => tile !== maze.start && adjacentTiles(maze, tile).filter((n) => !maze.walls[n]).length === 1);
  leaves.sort((a, b) => distances[b] - distances[a]);
  maze.exit = leaves[0];
  maze.gate = adjacentTiles(maze, maze.exit).find((tile) => !maze.walls[tile]);
  const reachable = distancesFrom(maze, maze.start, { blockGate: true });
  const candidates = reachable.tiles.filter((tile) => tile !== maze.start);
  candidates.sort((a, b) => reachable.distances[b] - reachable.distances[a]);
  maze.key = candidates[random.int(Math.min(4, candidates.length))];
  const keyPath = findPath(maze, maze.start, maze.key, { blockGate: true });
  const exitPath = findPath(maze, maze.key, maze.exit);
  maze.solution = [...keyPath, ...exitPath];
  maze.parSteps = maze.solution.length;
  maze.parSeconds = Math.max(35, Math.round(maze.parSteps * 1.15));
}
function placePickups(maze, random, settings) {
  const reserved = new Set([maze.start, maze.key, maze.gate, maze.exit]);
  const tiles = random.shuffle(distancesFrom(maze, maze.start).tiles.filter((tile) => !reserved.has(tile)));
  const take = (amount) => tiles.splice(0, amount);
  maze.gems = take(settings.gems);
  maze.oils = take(3 + maze.floor);
  // Traps never occupy objectives or the first few entrance tiles.
  const distance = distancesFrom(maze, maze.start).distances;
  maze.traps = tiles.filter((tile) => distance[tile] > 5).slice(0, 2 + maze.floor);
  const choices = random.shuffle(shortcutCandidates(maze)).filter((s) => ![s.from, s.to].some((t) => reserved.has(t)));
  maze.shortcut = choices.find((s) => (findPath(maze, s.from, s.to)?.length ?? 0) > 8) ?? choices[0];
  if (maze.shortcut && random() > 0.5) {
    [maze.shortcut.from, maze.shortcut.to] = [maze.shortcut.to, maze.shortcut.from];
  }
}
function placeWardens(maze, random, count) {
  const forbidden = new Set([maze.start, maze.key, maze.gate, maze.exit, ...maze.traps, ...maze.solution]);
  const distance = distancesFrom(maze, maze.start).distances;
  const candidates = random.shuffle(distancesFrom(maze, maze.start).tiles)
    .filter((tile) => distance[tile] > 6 && !forbidden.has(tile));
  maze.wardens = [];
  const used = new Set();
  for (const tile of candidates) {
    const next = adjacentTiles(maze, tile).find((n) => !maze.walls[n] && !forbidden.has(n) && !used.has(n));
    if (next === undefined || used.has(tile)) continue;
    // Two waypoints form a closed ping-pong loop: predictable even when waiting.
    maze.wardens.push({ route: [tile, next], phase: random.int(2) });
    used.add(tile);
    used.add(next);
    if (maze.wardens.length === count) break;
  }
}
export function generateMaze(seed, floor) {
  const settings = FLOOR_TABLE[floor - 1];
  if (!settings) throw new RangeError('Floor must be between 1 and 5');
  const random = createRandom(`${seed}/floor/${floor}`);
  const maze = {
    width: settings.width, height: settings.height, floor,
    name: settings.name, seed: hashSeed(`${seed}:${floor}`),
    walls: new Uint8Array(settings.width * settings.height).fill(1),
    start: settings.width + 1,
  };
  carvePassages(maze, random);
  maze.loops = addLoops(maze, random, floor);
  placeObjectives(maze, random);
  placePickups(maze, random, settings);
  placeWardens(maze, random, settings.wardens);
  maze.walkable = maze.walls.reduce((sum, wall) => sum + (wall === 0 ? 1 : 0), 0);
  return maze;
}

// Time-expanded navigation plans safe movement against the actual next-step patrol phase.
export function findSafePath(state, target, knownOnly = false) {
  const maze = state.maze;
  const queue = [{ tile: state.player.tile, time: 0, parent: -1 }];
  const seen = new Set([`${state.player.tile}:0`]);
  let found = -1;
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const item = queue[cursor];
    if (item.tile === target) { found = cursor; break; }
    const options = { blockGate: !state.hasKey && !state.gateOpen, known: knownOnly ? state.explored : null };
    for (const tile of [...adjacentTiles(maze, item.tile), item.tile]) {
      if (tile !== item.tile && !canTraverse(maze, item.tile, tile, options)) continue;
      const danger = state.wardens.some((warden) => {
        const before = warden.route[(warden.phase + item.time) % warden.route.length];
        const after = warden.route[(warden.phase + item.time + 1) % warden.route.length];
        return tile === after || (item.tile === after && tile === before);
      });
      const key = `${tile}:${(item.time + 1) % 2}`;
      if (danger || seen.has(key)) continue;
      seen.add(key);
      queue.push({ tile, time: item.time + 1, parent: cursor });
    }
  }
  if (found < 0) return null;
  const result = [];
  while (queue[found].parent !== -1) {
    result.push(queue[found].tile);
    found = queue[found].parent;
  }
  return result.reverse();
}
