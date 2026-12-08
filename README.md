# Harbor Cup — Ember Cats vs Harbor Gulls

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/gongjue1/makefun-best-soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/gongjue1/makefun-best-soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Harbor Cup** is an original five-a-side street football game for desktop
browsers, built for the make.fun bounty “Make the best soccer game”
(best-soccer-game-20261207-1600, $100 prize pool, fifty paid places).

You are the **Ember Cats** (amber) against the **Harbor Gulls** (teal), two
minutes on the clock, most goals wins. The harbour crowd is watching from
all four stands, and it gets up when the ball crosses the line.

## Play

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. The game is plain static
files under `game/` with no build step and no network request.

- **WASD / arrow keys** — move the highlighted Cat (control passes to the
  Cat nearest the ball)
- **SPACE** — pass to the teammate best placed up the pitch
- **X or mouse click** — shoot at the Gulls' goal (click low or high to
  place it)
- **SHIFT** — sprint; sprinting drains stamina, and a tired Cat runs slower
- **ENTER** — kick off · **R** — play again after full time

## What makes it a match, not a kickabout

- **Passing, pressing, shooting and stamina.** Teammates hold a formation
  that slides toward the ball and make runs in behind; the Gulls press the
  carrier with their nearest players and mark goal-side; keepers guard
  their line and rush a slow ball in the box. Sprinting is a resource:
  burn it chasing and you jog back.
- **Feel.** A pass travels flat and true, a shot rises off the boot with
  its shadow left behind, and the crowd jumps to its feet and cheers when
  a goal goes in.
- **A complete game.** A marked pitch with boxes, spots and corner arcs,
  two goals with nets, two five-player teams in readable kits, a ball that
  reads at speed, a scoreboard with the clock, and a match that ends at
  full time with a result. Street rules: the boards keep the ball live,
  so there are no throw-ins and the game never stops.
- **Original.** The teams, names, art, sounds and music are all made for
  this game. The whistle, the kick thump and the crowd cheer are
  synthesised in code; there are no audio files.

## Layout

- `game/src/config.js` — pitch, teams, tuning constants
- `game/src/physics.js` — ball and player physics, goal detection
- `game/src/world.js` — match state: kickoff, possession, goals, clock
- `game/src/ai.js` — off-ball movement: shape, pressing, keepers
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — pitch, players, crowd, scoreboard, screens
- `game/src/audio.js` — synthesised kick, whistle and cheer
- `game/src/shots.js` — the staged states the screenshots are taken from
- `game/src/main.js` — the game loop

## Screenshots

Four real renders of the game's own code, taken in a headless browser
from the staged states in `game/src/shots.js`: the goal (cover), open
play, the shot, and full time.
