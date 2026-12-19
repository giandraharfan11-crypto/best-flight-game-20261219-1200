# Lentera Langit — Archipelago Flight

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/giandraharfan11-crypto/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/giandraharfan11-crypto/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Entri resmi untuk kompetisi make.fun best-flight-game-20261219-1200; badge di atas menandai status kompetisi entri ini.

A golden-hour flight game over a tropical archipelago. Thread the glowing
rings in order, manage fuel and crosswind, then bring your little seaplane
home to the island runway before the light fades.

## How to play

Open `game/index.html` in a desktop browser, or run the local server:

```sh
node serve.ts
# then visit the printed localhost address on port 8080
```

Press **Enter** to start a mission. Fly through every ring in sequence —
the HUD arrow and minimap always point at the next one — then land on the
runway. A gentle touchdown earns a landing bonus; arriving hot or steep
damages the airframe. Each level adds rings, stronger crosswind, and a
tighter fuel margin.

## Controls

| Input | Action |
| --- | --- |
| W / S or Shift / Ctrl | Throttle up / down |
| Arrow Up / Arrow Down, or mouse Y | Pitch |
| Arrow Left / Arrow Right, A / D, or mouse X | Bank / roll |
| Q / E | Rudder yaw |
| Space | Air brake |
| C | Chase / cockpit camera |
| P | Pause |
| R | Restart mission |
| M | Mute |

## Mission

- Clear all rings in order; chained rings build a score combo.
- Watch altitude, airspeed, heading, vertical speed, and fuel.
- Slow flight stalls: lower the nose and add power to recover.
- Land on the lit runway after the final ring to complete the level.

## Levels

1. **Senja Pertama** — five rings, gentle breeze, full tank.
2. **Angin Silang** — seven rings and a real crosswind on final.
3. **Cahaya Terakhir** — nine rings as the runway lights take over.
4. **Malam Lentera** — eleven rings, strong wind, tight fuel.

Press **Tab** in flight for the mission map with island names and the
full ring route. Screenshot scenes are reproducible with
`?shot=cover|cockpit|landing|map&seed=7`.

## Technology

Vanilla HTML, CSS, and JavaScript modules on a 2D canvas with a custom
perspective projector. Procedural WebAudio sound (engine, wind, chimes,
stall warning) with no external assets and no network requests. The
`main.ts` entry point packages `game/` and `screenshots/` into an output
directory and writes the dossier.
