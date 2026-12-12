// Resolves a player turn atomically: walking, patrols, catches, traps, keys, and gates.
import { CATCH_SECONDS, TRAP_SECONDS } from './config.js';
import { adjacentTiles, canTraverse } from './maze.js';
import { completeFloor, exploreAroundPlayer, logEvent } from './state.js';

export function wardenTile(warden, ahead = 0) {
  return warden.route[(warden.phase + ahead) % warden.route.length];
}
export function catchPlayer(state) {
  state.catches++;
  state.elapsed += CATCH_SECONDS;
  state.player.tile = state.maze.start;
  state.player.previous = state.maze.start;
  state.player.glide = 1;
  state.pointerPath = [];
  state.lastSound = 'caught';
  logEvent(state, 'Warden caught you! Entrance returned. +12s.', 'red');
}
function collectPickups(state) {
  const tile = state.player.tile;
  if (!state.hasKey && tile === state.maze.key) {
    state.hasKey = true;
    state.lastSound = 'key';
    logEvent(state, 'Brass key found. Now unlock the gate.', 'gold');
  }
  if (state.gemTiles.delete(tile)) {
    state.gems++;
    state.lastSound = 'gem';
    logEvent(state, 'Cut amber collected. +100 score.', 'gold');
  }
  if (state.oilTiles.delete(tile)) {
    state.oil = 1;
    state.lastSound = 'oil';
    logEvent(state, 'Oil flask filled your lantern.', 'gold');
  }
}
function openShortcut(state, target) {
  const secret = state.maze.shortcut;
  if (!secret || secret.opened || secret.tile !== target || state.player.tile !== secret.from) return false;
  secret.opened = true;
  state.maze.walls[target] = 0;
  state.maze.walkable++;
  state.lastSound = 'gate';
  logEvent(state, 'Cracked wall opened: a one-way passage!', 'cyan');
  return true;
}
export function stepPlayer(state, dx, dy) {
  if (state.mode !== 'playing') return false;
  const { maze, player } = state;
  const waiting = dx === 0 && dy === 0;
  if (!waiting && Math.abs(dx) + Math.abs(dy) !== 1) return false;
  const target = player.tile + dx + dy * maze.width;
  if (!waiting) {
    if (!adjacentTiles(maze, player.tile).includes(target)) return false;
    if (maze.walls[target] && !openShortcut(state, target)) return false;
    if (target === maze.gate && !state.gateOpen) {
      if (!state.hasKey) {
        logEvent(state, 'The brass gate needs its key.', 'gold');
        state.pointerPath = [];
        return false;
      }
      state.gateOpen = true;
      state.lastSound = 'gate';
      logEvent(state, 'Brass gate unlocked. Reach the portal!', 'cyan');
    }
    if (!canTraverse(maze, player.tile, target)) return false;
  }
  state.lastSound ??= 'step';
  const before = player.tile;
  const previousWardens = state.wardens.map((warden) => wardenTile(warden));
  player.previous = before;
  player.tile = target;
  player.glide = waiting ? 1 : 0;
  state.steps++;
  state.oil = Math.max(0, state.oil - 0.0013);
  if (waiting) state.waits++;
  for (const warden of state.wardens) warden.phase = (warden.phase + 1) % warden.route.length;
  const caught = state.wardens.some((warden, i) =>
    wardenTile(warden) === target || (wardenTile(warden) === before && previousWardens[i] === target));
  if (caught) {
    catchPlayer(state);
  } else {
    collectPickups(state);
    if (maze.traps.includes(target) && !state.sprungTraps.has(target)) {
      state.sprungTraps.add(target);
      state.trapHits++;
      state.elapsed += TRAP_SECONDS;
      state.steps += 3;
      player.tile = before;
      player.previous = before;
      player.glide = 1;
      state.pointerPath = [];
      state.lastSound = 'caught';
      logEvent(state, 'Spike trap! Knocked back. +5s, +3 steps.', 'red');
    }
  }
  exploreAroundPlayer(state);
  if (player.tile === maze.exit && state.gateOpen) completeFloor(state);
  return true;
}
export function stepTowardTile(state, tile) {
  if (tile === state.player.tile) return stepPlayer(state, 0, 0);
  const width = state.maze.width;
  const dx = tile % width - state.player.tile % width;
  const dy = Math.floor(tile / width) - Math.floor(state.player.tile / width);
  return stepPlayer(state, dx, dy);
}
