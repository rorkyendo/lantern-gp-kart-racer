# Lantern GP — 4 Tracks, 8 Karts, 6 Items, 3 Laps

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/rorkyendo/lantern-gp-kart-racer/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/rorkyendo/lantern-gp-kart-racer/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A complete original kart racer that plays offline in a desktop browser.
Race seven AI rivals through a lantern festival: drift for tiered boosts,
grab item boxes, ride boost pads, hunt each track's shortcut alley and
cross the finish first — over one race, or a four-track points cup.

## What's inside

- **4 tracks, 3 laps each** — Lantern Market (dusk stalls), Bamboo Ridge
  (morning switchbacks), Harbor Lights (night port), Ember Caldera
  (volcano final). Each has its own palette, scenery, bends, hills and a
  marked shortcut alley where off-road drag is waived.
- **8 karts** — you plus Mina, Kiko, Rafi, Sora, Bimo, Lila and Taro, each
  with their own colours, racing lines, item use and gentle rubber-banding.
- **6 items** — Ember Boost, Paper Shield, Ink Slick, Coin Magnet, Gust
  Horn and Lantern Star. Roulette weights lean toward comebacks: trailing
  racers roll stronger items, leaders mostly get defence.
- **Drift-boost** — hold SHIFT while steering; sparks charge blue, orange,
  then purple, and releasing fires a tiered boost.
- **Race systems** — starting grid and countdown, lap counter and lap
  times, live position, minimap, coins that raise top speed, boost pads,
  spin-outs that hit exactly once, results table and Festival Cup points
  (15-12-10-8-6-4-2-1).
- **Procedural everything** — canvas-drawn karts and scenery, WebAudio
  engine/skid/jingles and a pentatonic festival loop. No assets, no
  network requests.

## Controls

| Input | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake |
| ← → / A D | Steer |
| SHIFT + steer | Drift (release for boost) |
| SPACE | Use item |
| P / R / M | Pause / restart / mute |
| Mouse | Menus, track cards, results |

## Run it

```sh
node serve.ts          # then open http://localhost:8080
MAKEFUN_OUTPUT_DIR=out node main.ts   # build the entry dossier
```

Entry for the [make.fun best kart racer game bounty](https://make.fun/bounty/best-kart-racer-game-20261222-1600).
MIT licensed.
