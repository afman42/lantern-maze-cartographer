// Paints the entire atlas: beveled stone maze, remembered ink, lantern, HUD, and overlays.
// Rendering reads simulation state only; screenshot views use this identical renderer.
import { COLORS as C, FLOOR_TABLE, TITLE, formatTime, clamp } from './config.js';
import { coordinates } from './maze.js';
import { tileVariation } from './random.js';
import { mappingPercent, currentObjective, scoreFloor, totalResults, lanternRadius } from './state.js';
import { wardenTile } from './actors.js';

const FONT = '"Trebuchet MS", Arial, sans-serif';
const MONO = '"Courier New", monospace';
export function getLayout(width, height, maze) {
  const split = Math.round(width * 0.64);
  const boardLeft = 142;
  const availableHeight = height - 126;
  const tile = Math.floor(Math.min((split - boardLeft - 36) / maze.width, availableHeight / maze.height));
  const boardWidth = tile * maze.width;
  const boardHeight = tile * maze.height;
  return {
    width, height, split, tile,
    boardX: boardLeft + Math.floor((split - boardLeft - boardWidth) / 2),
    boardY: 76 + Math.floor((availableHeight - boardHeight) / 2),
    boardWidth, boardHeight, right: split + 12, panelWidth: width - split - 28,
    floorButtons: Array.from({ length: 5 }, (_, i) => ({ x: 240 + i * 72, y: 300, w: 58, h: 34, floor: i + 1 })),
  };
}
function rect(ctx, x, y, width, height, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
}
function line(ctx, x1, y1, x2, y2, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
function text(ctx, value, x, y, size = 14, color = C.text, weight = 400, align = 'left', family = FONT) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(String(value), x, y);
}
function circle(ctx, x, y, radius, color, stroke = false, thickness = 1) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, radius), 0, Math.PI * 2);
  if (stroke) { ctx.strokeStyle = color; ctx.lineWidth = thickness; ctx.stroke(); }
  else { ctx.fillStyle = color; ctx.fill(); }
}
function polygon(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fill();
}
function panel(ctx, x, y, width, height, label, note = '') {
  rect(ctx, x, y, width, height, C.panel);
  rect(ctx, x, y, 3, height, '#3b6265');
  line(ctx, x, y, x + width, y, C.border);
  text(ctx, label, x + 14, y + 21, 13, C.gold, 700);
  if (note) text(ctx, note, x + width - 12, y + 21, 13, C.muted, 400, 'right');
}
function tileCenter(layout, maze, tile) {
  const [x, y] = coordinates(maze, tile);
  return [layout.boardX + (x + 0.5) * layout.tile, layout.boardY + (y + 0.5) * layout.tile];
}
function drawHeader(ctx, state, layout) {
  const { width } = layout;
  rect(ctx, 0, 0, width, 65, '#0b252b');
  line(ctx, 22, 64, width - 22, 64, '#416365');
  text(ctx, 'LANTERN MAZE', 24, 31, 27, C.text, 700);
  text(ctx, "THE CARTOGRAPHER’S DESCENT", 25, 51, 13, C.gold, 700);
  const percent = mappingPercent(state);
  text(ctx, `Floor ${state.floor}/5`, 375, 30, 22, C.gold, 700);
  const seedLabel = state.seed.length > 16 ? `${state.seed.slice(0, 15)}…` : state.seed;
  text(ctx, `SEED ${seedLabel}`, 376, 51, 13, C.muted, 700);
  text(ctx, `${percent}% MAPPED`, 557, 29, 20, C.cyan, 700);
  rect(ctx, 558, 42, 140, 5, '#243e42');
  rect(ctx, 558, 42, 140 * percent / 100, 5, C.cyan);
  text(ctx, `◆ ${state.gems} AMBER`, 737, 30, 16, C.gold, 700);
  text(ctx, `HINTS ${state.hints}/3`, 900, 30, 16, C.text, 700);
  text(ctx, state.muted ? 'M  SOUND OFF' : 'M  SOUND ON', width - 25, 30, 13, C.muted, 700, 'right');
  text(ctx, 'A FIELD ATLAS IN FIVE FLOORS', width - 25, 51, 13, C.muted, 400, 'right');
}
function drawFieldNotes(ctx, state, layout) {
  const x = 24, middle = 80;
  text(ctx, 'EXPEDITION', x, 94, 13, C.muted, 700);
  text(ctx, String(state.floor).padStart(2, '0'), x - 3, 151, 54, '#74958e', 700, 'left', MONO);
  text(ctx, 'OF FIVE', x, 172, 13, C.muted, 700);
  line(ctx, x, 187, 119, 187, '#35555a');
  text(ctx, 'LANTERN OIL', x, 210, 13, C.gold, 700);
  rect(ctx, x, 220, 94, 8, '#264248');
  rect(ctx, x, 220, Math.max(2, 94 * state.oil), 8, C.gold);
  text(ctx, `${Math.round(state.oil * 100)}%`, x, 249, 19, C.text, 700, 'left', MONO);
  const [px, py] = coordinates(state.maze, state.player.tile);
  const [ex, ey] = coordinates(state.maze, state.maze.exit);
  const distance = Math.abs(ex - px) + Math.abs(ey - py);
  text(ctx, 'WAY OUT', x, 283, 13, C.cyan, 700);
  const cx = middle - 10, cy = 315;
  circle(ctx, cx, cy, 20, '#3a6468', true);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.atan2(ey - py, ex - px));
  polygon(ctx, [[15, 0], [-10, -7], [-5, 0], [-10, 7]], C.cyan);
  ctx.restore();
  text(ctx, `${distance} tiles`, x, 356, 18, C.text, 700);
  text(ctx, 'to portal', x, 376, 13, C.muted);
  text(ctx, 'H  Reveal path', x, 409, 13, C.gold, 700);
  line(ctx, 135, 78, 135, layout.height - 55, '#24464d');
}
function drawStone(ctx, x, y, size, lit, remembered, variation) {
  const body = lit ? '#28555a' : remembered ? '#183e44' : '#103037';
  const top = lit ? '#5a827a' : remembered ? '#335a5d' : '#21434b';
  rect(ctx, x + 1, y + 1, size - 2, size - 2, body);
  rect(ctx, x + 1, y + 1, size - 2, Math.max(2, size * 0.16), top);
  rect(ctx, x + 1, y + size - 4, size - 2, 3, '#08262d');
  rect(ctx, x + size - 3, y + 4, 2, size - 6, '#09282e');
  if (variation > 0.35) {
    const offset = Math.floor(variation * (size - 6));
    rect(ctx, x + 3 + offset * 0.4, y + 4, 3, 2, lit ? '#86a16b' : '#375d52');
    if (variation > 0.7) rect(ctx, x + size - 7, y + size - 8, 2, 3, '#416855');
  }
}
function drawFloor(ctx, x, y, size, lit, remembered, variation) {
  rect(ctx, x, y, size, size, lit ? (variation > 0.5 ? '#d0b880' : '#dcc38d') : remembered ? '#667265' : '#112d32');
  if (remembered || lit) {
    line(ctx, x, y + size - 1, x + size, y + size - 1, lit ? '#baa575' : '#52635a');
    if (variation > 0.6) rect(ctx, x + size * 0.28, y + size * 0.32, 2, 1, lit ? '#ad956c' : '#83907a');
  }
}
function drawKey(ctx, x, y, size, color = C.gold) {
  circle(ctx, x - size * 0.18, y - size * 0.08, size * 0.2, color, true, 2.5);
  line(ctx, x - size * 0.02, y, x + size * 0.32, y + size * 0.24, color, 3);
  line(ctx, x + size * 0.21, y + size * 0.12, x + size * 0.32, y - size * 0.04, color, 2);
}
function drawGate(ctx, x, y, size, open) {
  const color = open ? C.cyan : '#f6c76c';
  rect(ctx, x - size * 0.42, y - size * 0.43, size * 0.84, size * 0.12, color);
  for (let bar = 0; bar < 4; bar++) {
    const bx = x - size * 0.34 + bar * size * 0.22;
    const offset = open ? size * 0.22 : 0;
    line(ctx, bx + offset, y - size * 0.3, bx + offset, y + size * (open ? 0 : 0.4), color, 2);
  }
  if (open) text(ctx, '✓', x, y + size * 0.3, Math.max(13, size * 0.65), '#16494a', 700, 'center');
}
function drawPortal(ctx, x, y, size, time, open) {
  const pulse = 0.86 + Math.sin(time * 2.8) * 0.09;
  circle(ctx, x, y, size * 0.52, '#081e28');
  circle(ctx, x, y, size * 0.39 * pulse, C.cyan, true, 2.5);
  circle(ctx, x, y, size * 0.23, '#2d797c', true, 1);
  circle(ctx, x, y, 3, open ? '#c5fff0' : '#65b8b5');
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + time * 0.3;
    circle(ctx, x + Math.cos(a) * size * 0.43, y + Math.sin(a) * size * 0.43, 1.5, '#c1fff0');
  }
}
function drawGem(ctx, x, y, size, remembered = false) {
  polygon(ctx, [[x, y - size * 0.3], [x + size * 0.25, y - size * 0.06], [x, y + size * 0.31], [x - size * 0.25, y - size * 0.06]], remembered ? '#c7a36a' : '#bc6c38');
  polygon(ctx, [[x, y - size * 0.3], [x + size * 0.25, y - size * 0.06], [x, y + size * 0.06]], '#ffe4a0');
}
function drawTrap(ctx, x, y, size, spent) {
  rect(ctx, x - size * 0.37, y + size * 0.18, size * 0.74, 3, '#704c3d');
  for (let i = -1; i <= 1; i++) {
    const px = x + i * size * 0.23;
    polygon(ctx, [[px - size * 0.1, y + size * 0.17], [px, y - size * (spent ? 0 : 0.22)], [px + size * 0.1, y + size * 0.17]], spent ? '#9b7960' : '#9c4b3a');
  }
}
function drawCartographer(ctx, x, y, size) {
  circle(ctx, x, y + size * 0.15, size * 0.34, '#372e29');
  polygon(ctx, [[x - size * 0.3, y + size * 0.33], [x - size * 0.22, y - size * 0.12], [x, y - size * 0.38], [x + size * 0.24, y - size * 0.12], [x + size * 0.28, y + size * 0.33]], '#173f4d');
  circle(ctx, x, y - size * 0.06, size * 0.13, '#f6ddab');
  line(ctx, x - size * 0.2, y + size * 0.11, x - size * 0.31, y + size * 0.27, '#fff0c3', 2);
  rect(ctx, x - size * 0.35, y + size * 0.1, size * 0.17, size * 0.2, '#f9e2b4');
  line(ctx, x + size * 0.16, y + size * 0.08, x + size * 0.43, y, '#654f32', 2);
  circle(ctx, x + size * 0.43, y, size * 0.12, '#fffad0');
  circle(ctx, x + size * 0.43, y, size * 0.19, '#ffce62', true, 1.5);
}
function drawWarden(ctx, x, y, size) {
  circle(ctx, x, y, size * 0.36, '#351b27');
  polygon(ctx, [[x, y - size * 0.4], [x + size * 0.3, y - size * 0.08], [x + size * 0.25, y + size * 0.36], [x - size * 0.25, y + size * 0.36], [x - size * 0.3, y - size * 0.08]], '#c85253');
  rect(ctx, x - size * 0.2, y - size * 0.1, size * 0.4, size * 0.1, '#ffcab2');
  circle(ctx, x, y + size * 0.14, 2, '#ffb388');
}
function drawLandmarkLabel(ctx, layout, maze, tile, label, color, below = false) {
  const [x, y] = tileCenter(layout, maze, tile);
  const desired = below ? y + layout.tile * 0.8 : y - layout.tile * 0.75;
  const ty = clamp(desired, layout.boardY + 14, layout.boardY + layout.boardHeight - 5);
  ctx.font = `700 13px ${FONT}`;
  const width = ctx.measureText(label).width + 10;
  const lx = clamp(x, layout.boardX + width / 2, layout.boardX + layout.boardWidth - width / 2);
  rect(ctx, lx - width / 2, ty - 13, width, 18, '#09292f');
  text(ctx, label, lx, ty, 13, color, 700, 'center');
}
function drawMaze(ctx, state, layout, time) {
  const { maze } = state;
  const { boardX: bx, boardY: by, tile: size, boardWidth: bw, boardHeight: bh } = layout;
  rect(ctx, bx - 7, by - 7, bw + 14, bh + 14, '#34545a');
  rect(ctx, bx - 4, by - 4, bw + 8, bh + 8, '#071d23');
  for (let tile = 0; tile < maze.walls.length; tile++) {
    const x = bx + tile % maze.width * size;
    const y = by + Math.floor(tile / maze.width) * size;
    const variation = tileVariation(maze.seed, tile);
    if (maze.walls[tile]) drawStone(ctx, x, y, size, state.visible[tile], state.explored[tile], variation);
    else drawFloor(ctx, x, y, size, state.visible[tile], state.explored[tile], variation);
  }
  // The warm additive halo stays underneath every actor and object.
  const [previousX, previousY] = tileCenter(layout, maze, state.player.previous);
  const [targetX, targetY] = tileCenter(layout, maze, state.player.tile);
  const ease = 1 - Math.pow(1 - state.player.glide, 3);
  const px = previousX + (targetX - previousX) * ease;
  const py = previousY + (targetY - previousY) * ease;
  ctx.save();
  ctx.beginPath();
  ctx.rect(bx, by, bw, bh);
  ctx.clip();
  const glow = ctx.createRadialGradient(px, py, 1, px, py, size * lanternRadius(state));
  glow.addColorStop(0, '#ffdd873c');
  glow.addColorStop(0.35, '#ffd26a14');
  glow.addColorStop(1, '#ffc35e00');
  ctx.fillStyle = glow;
  ctx.fillRect(bx, by, bw, bh);
  ctx.restore();
  const drawAt = (tile, draw) => {
    if (!state.explored[tile]) return;
    const [x, y] = tileCenter(layout, maze, tile);
    ctx.save();
    ctx.globalAlpha = state.visible[tile] ? 1 : 0.68;
    draw(x, y);
    ctx.restore();
  };
  for (const tile of state.gemTiles) drawAt(tile, (x, y) => drawGem(ctx, x, y, size));
  for (const tile of maze.traps) drawAt(tile, (x, y) => drawTrap(ctx, x, y, size, state.sprungTraps.has(tile)));
  for (const tile of state.oilTiles) drawAt(tile, (x, y) => {
    rect(ctx, x - size * 0.15, y - size * 0.2, size * 0.3, size * 0.45, '#54725e');
    rect(ctx, x - size * 0.08, y - size * 0.3, size * 0.16, size * 0.12, C.gold);
    circle(ctx, x, y + 1, size * 0.07, '#f6e49c');
  });
  const [sx, sy] = tileCenter(layout, maze, maze.start);
  text(ctx, '↑', sx, sy + size * 0.26, size * 0.75, '#a6bebe', 700, 'center');
  if (!state.hasKey) drawAt(maze.key, (x, y) => drawKey(ctx, x, y, size));
  const secret = maze.shortcut;
  if (secret && (state.visible[secret.tile] || state.explored[secret.from])) {
    const [x, y] = tileCenter(layout, maze, secret.tile);
    if (!secret.opened) {
      line(ctx, x - 3, y - size * 0.3, x + 2, y - 1, '#8da88d');
      line(ctx, x + 2, y - 1, x - 2, y + size * 0.3, '#8da88d');
    } else text(ctx, '›', x, y + 5, size * 0.8, C.cyan, 700, 'center');
  }
  if (state.hintUntil > state.totalClock && state.hintPath.length) {
    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(targetX, targetY);
    for (const tile of state.hintPath) ctx.lineTo(...tileCenter(layout, maze, tile));
    ctx.strokeStyle = '#ffe2a0';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  for (const warden of state.wardens) {
    const next = wardenTile(warden, 1), tile = wardenTile(warden);
    if (state.explored[next] || state.visible[tile]) {
      const [x, y] = tileCenter(layout, maze, next);
      circle(ctx, x, y, size * 0.28, '#ff8077', true, 2);
      line(ctx, x - 4, y, x + 4, y, '#ffb0a0', 2);
      line(ctx, x, y - 4, x, y + 4, '#ffb0a0', 2);
    }
    if (state.explored[tile]) {
      const [x, y] = tileCenter(layout, maze, tile);
      drawWarden(ctx, x, y, size);
      const [nx, ny] = tileCenter(layout, maze, next);
      circle(ctx, x + (nx - x) * 0.38, y + (ny - y) * 0.38, 2, '#ffc0ac');
    }
  }
  // The portal beacon and gate are public landmarks, even before their rooms are mapped.
  const [gx, gy] = tileCenter(layout, maze, maze.gate);
  const [ex, ey] = tileCenter(layout, maze, maze.exit);
  drawGate(ctx, gx, gy, size, state.gateOpen);
  drawPortal(ctx, ex, ey, size, time, state.gateOpen);
  drawCartographer(ctx, px, py, size);
  drawLandmarkLabel(ctx, layout, maze, maze.exit, 'EXIT', C.cyan);
  drawLandmarkLabel(ctx, layout, maze, maze.gate, state.gateOpen ? 'OPEN' : 'GATE', C.gold, true);
  text(ctx, maze.name.toUpperCase(), bx, by - 14, 13, C.muted, 700);
  text(ctx, `${maze.width} × ${maze.height}`, bx + bw, by - 14, 13, C.muted, 400, 'right');
}
function drawMinimap(ctx, state, layout) {
  const { right: x, panelWidth: width } = layout;
  panel(ctx, x, 76, width, 144, 'MAP / INK MEMORY', `${mappingPercent(state)}% charted`);
  const maze = state.maze;
  const tile = Math.min(198 / maze.width, 105 / maze.height);
  const mx = x + 16 + Math.floor((198 - tile * maze.width) / 2);
  const my = 108 + Math.floor((105 - tile * maze.height) / 2);
  rect(ctx, x + 13, 104, 204, 107, '#061d23');
  for (let id = 0; id < maze.walls.length; id++) {
    if (!state.explored[id]) continue;
    const tx = mx + id % maze.width * tile;
    const ty = my + Math.floor(id / maze.width) * tile;
    rect(ctx, tx, ty, tile + 0.2, tile + 0.2, maze.walls[id] ? '#416063' : '#cfb785');
  }
  const dot = (id, color, radius = 2.5) => {
    if (!state.explored[id]) return;
    circle(ctx, mx + (id % maze.width + 0.5) * tile, my + (Math.floor(id / maze.width) + 0.5) * tile, radius, color);
  };
  if (!state.hasKey) dot(maze.key, '#fff07a', 3);
  dot(maze.gate, state.gateOpen ? C.cyan : C.gold);
  dot(maze.exit, C.cyan, 3);
  dot(state.player.tile, '#ffffff', 3.5);
  const tx = x + 231;
  text(ctx, 'EVERY STEP', tx, 120, 16, C.text, 700);
  text(ctx, 'LEAVES INK.', tx, 140, 16, C.gold, 700);
  circle(ctx, tx + 4, 160, 3, '#ffffff');
  text(ctx, 'You / cartographer', tx + 14, 165, 13, C.muted);
  rect(ctx, tx, 177, 8, 8, '#cfb785');
  text(ctx, 'Remembered tiles', tx + 14, 185, 13, C.muted);
  rect(ctx, tx, 197, 8, 8, '#061d23');
  text(ctx, 'Uncharted dark', tx + 14, 205, 13, C.muted);
}
function drawRunPanel(ctx, state, layout) {
  const { right: x, panelWidth: width } = layout;
  panel(ctx, x, 229, width, 78, 'RUN', `PAR ${formatTime(state.maze.parSeconds)} / ${state.maze.parSteps} steps`);
  text(ctx, formatTime(state.elapsed), x + 14, 282, 33, C.text, 700, 'left', MONO);
  text(ctx, `${state.steps} STEPS`, x + 211, 270, 20, C.gold, 700);
  text(ctx, `SCORE ${scoreFloor(state)}  ·  BEST ${state.best}`, x + 212, 292, 13, C.muted, 700);
  text(ctx, 'TIME', x + 15, 299, 11, C.muted, 700);
}
function drawObjectivePanel(ctx, state, layout) {
  const { right: x, panelWidth: width } = layout;
  const objective = currentObjective(state);
  panel(ctx, x, 316, width, 57, 'OBJECTIVE');
  text(ctx, objective.title, x + 124, 339, 20, state.gateOpen ? C.cyan : C.gold, 700);
  text(ctx, objective.detail, x + 124, 360, 13, C.muted);
  text(ctx, `${state.hasKey ? '●' : '○'} KEY  ${state.gateOpen ? '●' : '○'} GATE`, x + 14, 360, 13, C.text, 700);
}
function drawLog(ctx, state, layout) {
  const { right: x, panelWidth: width } = layout;
  panel(ctx, x, 382, width, Math.max(58, layout.height - 412), 'LOG', 'RECENT EVENTS');
  state.logs.slice(0, 2).forEach((entry, i) => {
    const color = entry.kind === 'red' ? C.red : entry.kind === 'gold' ? C.gold : entry.kind === 'cyan' ? C.cyan : C.muted;
    text(ctx, `· ${entry.message}`, x + 14, 421 + i * 15, 13, color);
  });
}
function drawFooter(ctx, state, layout) {
  const y = layout.height - 30;
  rect(ctx, 0, y, layout.width, 30, '#091f26');
  line(ctx, 22, y, layout.width - 22, y, C.border);
  text(ctx, 'WASD / ↑↓←→ Move   CLICK Route   SPACE Wait   H Hint   P Pause   ? Help   R Restart   N New seed', 23, y + 20, 13, C.muted, 700);
  text(ctx, 'All art and sound drawn and synthesized in code; no external assets.', 23, layout.height - 37, 13, '#89a6a4');
}
function overlayBase(ctx, x, y, width, height) {
  rect(ctx, x + 6, y + 7, width, height, '#03111599');
  rect(ctx, x, y, width, height, '#0c292ff5');
  line(ctx, x, y, x + width, y, C.gold, 2);
  line(ctx, x, y + height, x + width, y + height, '#4a6e70');
  line(ctx, x, y, x, y + height, '#4a6e70');
  line(ctx, x + width, y, x + width, y + height, '#4a6e70');
}
function drawStart(ctx, state, layout) {
  const x = 162, y = 111, width = 607, height = 291;
  overlayBase(ctx, x, y, width, height);
  text(ctx, 'AN EXPEDITION INTO THE UNCHARTED', x + 26, y + 29, 13, C.gold, 700);
  text(ctx, 'LANTERN MAZE', x + 25, y + 73, 41, C.text, 700);
  text(ctx, "The Cartographer’s Descent", x + 27, y + 103, 23, C.cyan, 700);
  text(ctx, 'Carry the light. Leave a map. Find your way below.', x + 27, y + 133, 17, C.text);
  text(ctx, 'WASD / arrows move · Click mapped tiles to route · Space waits', x + 27, y + 159, 14, C.muted);
  text(ctx, 'Collect the brass key → unlock the gate → enter the cyan portal.', x + 27, y + 181, 14, C.muted);
  text(ctx, 'FLOOR', x + 26, 323, 13, C.gold, 700);
  for (const button of layout.floorButtons) {
    rect(ctx, button.x, button.y, button.w, button.h, button.floor === state.floor ? C.gold : '#25464d');
    text(ctx, button.floor, button.x + button.w / 2, button.y + 24, 20, button.floor === state.floor ? C.ink : C.text, 700, 'center');
  }
  text(ctx, `SEED ${state.seed}  ·  N new seed  ·  1–5 choose floor`, x + 27, 356, 13, C.muted);
  text(ctx, 'ANY KEY / CLICK TO BEGIN', x + 27, 383, 18, C.gold, 700);
}
function drawHelp(ctx, layout) {
  overlayBase(ctx, 195, 99, 550, 320);
  text(ctx, 'THE CARTOGRAPHER’S HANDBOOK', 220, 135, 25, C.gold, 700);
  const rows = [
    ['WASD / arrows', 'Walk; hold a direction to keep moving.'],
    ['Mouse click', 'Route through tiles already in your atlas.'],
    ['Space / .', 'Wait one turn; wardens move, you stay.'],
    ['H · three per floor', 'True objective route for 5s; costs 80 score.'],
    ['P / ? / M', 'Pause / handbook / mute synthesized sound.'],
    ['R / N / Enter', 'Restart floor / new seed / descend after win.'],
  ];
  rows.forEach(([key, description], i) => {
    text(ctx, key, 221, 169 + i * 28, 14, C.text, 700);
    text(ctx, description, 385, 169 + i * 28, 13, C.muted);
  });
  text(ctx, '◆ Amber +100   ▥ Brass gate   ◉ Portal   Red + = next patrol tile', 220, 354, 13, C.gold, 700);
  text(ctx, 'Oil restores sight. Spikes: +5s/+3 steps. Warden: entrance/+12s.', 220, 378, 13, C.muted);
  text(ctx, 'Pale cracks open one way when bumped. ? / Esc to close.', 220, 401, 13, C.cyan);
}
function drawStars(ctx, count, x, y, size) {
  for (let i = 0; i < 3; i++) {
    const points = [];
    const cx = x + i * size * 1.35;
    for (let p = 0; p < 10; p++) {
      const angle = -Math.PI / 2 + p * Math.PI / 5;
      const radius = size * (p % 2 ? 0.23 : 0.5);
      points.push([cx + Math.cos(angle) * radius, y + Math.sin(angle) * radius]);
    }
    polygon(ctx, points, i < count ? C.gold : '#365156');
  }
}
function drawResults(ctx, state, layout) {
  const final = state.mode === 'final';
  const x = 151, y = final ? 90 : 125, width = final ? 978 : 627, height = final ? 337 : 265;
  overlayBase(ctx, x, y, width, height);
  const total = final ? totalResults(state) : state.results.at(-1);
  text(ctx, final ? 'THE DESCENT IS COMPLETE' : `FLOOR ${state.floor} / CHARTED`, x + 25, y + 39, final ? 34 : 30, C.text, 700);
  text(ctx, final ? 'Five floors. One atlas. A way home, drawn by your own steps.' : 'Your ink survives. Another uncharted floor waits below.', x + 27, y + 66, 16, C.cyan);
  drawStars(ctx, total.stars, x + width - 150, y + 40, 33);
  const metrics = [
    ['TOTAL TIME', formatTime(total.time)], ['STEPS', total.steps],
    ['MAPPED', `${total.mapped}%`], ['AMBER', total.gems], ['CATCHES', total.catches],
  ];
  const spacing = final ? 180 : 115;
  metrics.forEach(([label, value], i) => {
    text(ctx, label, x + 27 + i * spacing, y + 96, 13, C.muted, 700);
    text(ctx, value, x + 27 + i * spacing, y + 126, final ? 28 : 23, C.gold, 700, 'left', MONO);
  });
  if (final) {
    const headers = ['FLOOR / FIELD ATLAS', 'TIME', 'STEPS / PAR', 'MAP', 'AMBER', 'CATCH', 'STARS'];
    const columns = [27, 365, 475, 621, 708, 797, 880];
    rect(ctx, x + 17, y + 144, width - 34, 24, '#26464b');
    headers.forEach((label, i) => text(ctx, label, x + columns[i], y + 161, 13, C.text, 700));
    state.results.forEach((row, i) => {
      const ry = y + 188 + i * 24;
      if (i % 2 === 0) rect(ctx, x + 18, ry - 17, width - 36, 24, '#14363c');
      const values = [`0${row.floor}  ${row.name}`, formatTime(row.time), `${row.steps} / ${row.parSteps}`,
        `${row.mapped}%`, row.gems, row.catches, '★'.repeat(row.stars)];
      values.forEach((value, j) => text(ctx, value, x + columns[j], ry, 14, j === 6 ? C.gold : C.text, j === 0 ? 700 : 400));
    });
    text(ctx, `ATLAS SCORE ${total.score}   ·   BEST ${state.best}`, x + 26, y + 320, 18, C.gold, 700);
    text(ctx, 'N  Begin a new expedition', x + width - 27, y + 320, 16, C.cyan, 700, 'right');
  } else {
    text(ctx, `PAR ${formatTime(total.parTime)}  /  ${total.parSteps} steps    ·    SCORE ${total.score}`, x + 27, y + 167, 15, C.muted, 700);
    text(ctx, 'ENTER / CLICK TO DESCEND', x + 27, y + 207, 22, C.gold, 700);
    text(ctx, 'R retry this floor   ·   N new expedition', x + 27, y + 237, 14, C.muted);
  }
}
export function renderGame(ctx, state, width, height) {
  const layout = getLayout(width, height, state.maze);
  rect(ctx, 0, 0, width, height, C.background);
  drawHeader(ctx, state, layout);
  drawFieldNotes(ctx, state, layout);
  const time = state.shot ? 1.2 : state.animationClock;
  drawMaze(ctx, state, layout, time);
  drawMinimap(ctx, state, layout);
  drawRunPanel(ctx, state, layout);
  drawObjectivePanel(ctx, state, layout);
  drawLog(ctx, state, layout);
  drawFooter(ctx, state, layout);
  if (state.mode === 'start') drawStart(ctx, state, layout);
  if (state.mode === 'help') drawHelp(ctx, layout);
  if (state.mode === 'paused') {
    overlayBase(ctx, 248, 179, 430, 151);
    text(ctx, 'EXPEDITION PAUSED', 274, 225, 28, C.gold, 700);
    text(ctx, 'The clock and wardens are still.', 275, 257, 17, C.text);
    text(ctx, 'P / Esc / Click to return to your map', 275, 294, 15, C.muted);
  }
  if (state.mode === 'won' || state.mode === 'final') drawResults(ctx, state, layout);
  return layout;
}
