// Shared floor progression, readable colors, and timing constants for the descent.
export const TITLE = "Lantern Maze — The Cartographer's Descent";
export const FLOOR_TABLE = [
  { width: 15, height: 11, wardens: 1, gems: 5, name: 'The Ink Cellar' },
  { width: 19, height: 13, wardens: 2, gems: 7, name: 'The Brass Archive' },
  { width: 23, height: 15, wardens: 3, gems: 9, name: 'The Sunken Atlas' },
  { width: 25, height: 17, wardens: 3, gems: 11, name: 'The Hollow Meridian' },
  { width: 27, height: 19, wardens: 4, gems: 13, name: 'The Last Longitude' },
];
export const COLORS = {
  background: '#061c22', panel: '#102c32', border: '#315159',
  ink: '#153a3d', wall: '#18444a', wallTop: '#35626a',
  parchment: '#e6c891', gold: '#f6c76c', cyan: '#8aeee1',
  text: '#f6e9cd', muted: '#9cb7b4', red: '#ff8077',
  memory: '#797e67', dark: '#0b252b', green: '#b4d69a',
};
export const DIRECTIONS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const MOVE_SECONDS = 0.135;
export const HOLD_SECONDS = 0.155;
export const MAX_HINTS = 3;
export const CATCH_SECONDS = 12;
export const TRAP_SECONDS = 5;
export const BEST_KEY = 'lantern-maze-cartographer.best.v1';
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export function formatTime(seconds) {
  const tenths = Math.floor(Math.max(0, seconds) * 10);
  return `${String(Math.floor(tenths / 600)).padStart(2, '0')}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')}.${tenths % 10}`;
}
