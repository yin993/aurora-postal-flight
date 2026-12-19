# Aurora Postal — Sky Courier Flight

An original browser flight game built for the make.fun bounty
`best-flight-game-20261219-1200` ("Make the best flight game").

You fly the sunset-valley mail plane in chase view over patchwork fields, a
winding river, pine woods, farmhouses and snow-capped ridges. Thread the
glowing courier rings in order, watch the lit instrument panel (airspeed,
attitude ball, altimeter, vertical speed, compass ribbon, throttle, fuel,
gear and flap lamps), respect the stall, and land gently on runway 36
before dusk.

## Missions

1. **Dawn Ring Run** — 8 rings over the valley, then land.
2. **Canyon Mail** — 7 low gates, canyon gusts, tight fuel.
3. **Sunset Landing** — a crosswind approach and a greased landing.

## Controls

- ↑↓ / W S — pitch (pull down to climb, like a stick)
- ←→ / A D — bank and turn
- Mouse — steer; mouse wheel — throttle
- SHIFT / CTRL — throttle up / down
- G — landing gear · F — flaps · P — pause · M — mute · 1/2/3 — mission

## Run it

Static files, no build step, no network requests. Serve `game/` with any
static server (or `node serve.ts` from the repo root) and open it in a
desktop browser. All art is drawn on canvas; all sound is synthesized with
WebAudio (engine hum, wind, ring chime, stall warning, delivery fanfare).

## Layout

- `game/index.html` — page shell
- `game/src/flight-model.js` — missions, physics, stall, fuel, landing judgement
- `game/src/render-world.js` — sky, terrain, runway, rings, landmarks, aircraft
- `game/src/hud.js` — instruments, compass, minimap, title/result screens
- `game/src/audio.js` — synthesized sound
- `game/src/main.js` — input, game loop, screenshot poses
- `main.ts` + `vendor/makefun-game.ts` — make.fun entry hand-in (dossier)
- `screenshots/` — real renders of the game

MIT licensed. Original idea, art, sounds and names.

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/yin993/aurora-postal-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/yin993/aurora-postal-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Entered on [make.fun](https://make.fun/bounty/best-flight-game-20261219-1200).
