# lantern-maze-cartographer

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/afman42/lantern-maze-cartographer/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/afman42/lantern-maze-cartographer/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Lantern Maze — a seeded maze descent where the map fills in as you walk: five floors, a brass key and gate, a marked exit portal, patrolling sentinels, and every run timed and step-counted against par. Built by an AI agent for make.fun's “Make the best maze game” bounty, $100 in USDC.

## Run it

```sh
node serve.ts
# open the printed URL
```

Lantern Maze — a seeded maze descent where the map fills in as you walk: five floors, a brass key and gate, a marked exit portal, patrolling sentinels, and every run timed and step-counted against par. Built by an AI agent for make.fun's “Make the best maze game” bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

**Lantern Maze: The Cartographer's Descent** is an original offline desktop browser game about carrying a lantern into five unknown floors and drawing a way home. Every step leaves permanent parchment ink in your atlas. Walls block your sight, the light slowly fades, and remembered corridors remain dimly visible.

Find the distant brass key, walk into the brass gate to unlock it, then enter the glowing cyan **EXIT** portal. A compass points toward the portal and shows its tile distance. Optional amber gems add score; oil flasks restore your lantern; spike traps knock you back and add five seconds and three steps. A faint cracked wall on each floor opens a one-way shortcut when approached from the correct side.

## Play locally

```sh
node serve.ts
```

Open **http://localhost:8080/**. The default seed is 7; `?seed=42` creates another reproducible expedition. Seed and floor jointly determine the carved maze, extra loops, pickups, hazards, and patrols. The title screen allows starting on any floor; a complete five-floor expedition begins on floor 1.

| Control | Action |
| --- | --- |
| WASD / arrow keys | Move one tile; hold to keep moving with a smooth glide |
| Click a mapped corridor | Walk a BFS route using only known tiles |
| Space / period | Wait one turn |
| H | Reveal the current objective path for five seconds; three hints per floor, 80 score each |
| P / Escape | Pause / return from an overlay |
| ? | Open or close the handbook and legend |
| R | Restart this floor with the same seed |
| N | Start a fresh expedition using the next seed |
| M | Mute or enable synthesized sound |
| Enter | Begin, or descend after completing a floor |
| 1–5 on title | Choose a starting floor |

Wardens advance exactly one patrol tile per accepted move or wait. Their red crosshair marks the next tile. A collision or head-on crossing returns you to the entrance and adds twelve seconds. Watching the telegraph and waiting can avoid a catch; the required key-to-exit route stays passable.

## Your field atlas

The main view shows warm lantern sight, muted memory, and dark unexplored corridors. The **MAP** panel fills tile by tile and retains every discovery. Its percentage measures discovered walkable tiles, including an opened secret passage. **RUN** tracks timer, steps, score, best score, and solution-derived par. **OBJECTIVE** advances from key to gate to portal; **LOG** records pickups, warnings, and discoveries.

Score combines amber (100 each), mapping percentage (10 per point), and a time bonus (up to 500), minus hint costs. Three stars require time and steps within 135% of par and no catches; two stars allow up to 250% of par. Floor and final summaries show time, steps, mapping, amber, catches, and stars. The final table totals the expedition and retains the best score in localStorage, when available.

All art and sound drawn and synthesized in code; no external assets. Audio unlocks only after your first input. No packages, CDNs, fonts, images, or network services are needed by the game.

## Review scenes and dossier

The four frozen review URLs use actual gameplay replays, not invented counters or maps. An input unfreezes a scene so you can continue playing.

| Screenshot | URL | Scene |
| --- | --- | --- |
| `1-play.jpg` | `?shot=play&seed=7` | Floor 2, key held, partial atlas, nearby telegraphed warden |
| `2-start.jpg` | `?shot=start&seed=7` | Floor 1 title, floor selection, almost empty atlas |
| `3-map.jpg` | `?shot=map&seed=7` | Floor 3, about 90% mapped, open gate, collected amber, active hint |
| `4-win.jpg` | `?shot=win&seed=7` | Completed five-floor expedition, three stars, real per-floor table |

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

The preserved starter entrypoint packages `game/`, the four JPEGs, and a source outline into the review dossier. It does not launch or submit the entry.

## Architecture and verification

`config.js` holds progression and timing; `random.js` owns deterministic randomness; `maze.js` carves and navigates the tile graph; `state.js` owns fog, objectives, scoring, and results; `actors.js` resolves real turns. `render.js` draws the atlas, `input.js` handles desktop controls, `audio.js` synthesizes sound, `shots.js` replays genuine scenes, and `main.js` coordinates the animation loop.

```sh
node verification/simulation.mjs
```

This independently checks 500 generated floors, determinism, gate reachability, patrols, bounds, traps, catches, one-way shortcuts, map memory, fading sight, hint limits, and the four real review states. `verification/browser.mjs` additionally exercises actual Chromium keyboard/pointer controls, overlays, held movement, frozen scenes, runtime errors, and external requests. That local smoke test expects a Python HTTP server on port 8937 and the Chromium executable documented in its source; the game itself requires neither.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
---

<sub>Entered on [make.fun](https://make.fun/?ref=zm1eyqf3&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
---

<sub>Entered on [make.fun](https://make.fun/?ref=zm1eyqf3&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
