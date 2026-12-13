# 🏮 Emberfall — Reliquary of the Last Lantern

[![make.fun bounty](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/haozetw-afk/makefun-roguelike-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/haozetw-afk/makefun-roguelike-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

A complete **roguelike deckbuilder** in plain static files — no build step, no
libraries, no network requests, no image or audio assets. Everything you see is
CSS and emoji glyphs; every sound is synthesized with WebAudio.

The flood took the abbey, the bells, and every flame but one. You are the
Lantern Keeper. Climb the drowned reliquary room by room, build a deck from
what the water left behind, and ring the Last Bell before the dark does.

![Combat: hand, energy, enemy intents](screenshots/1-combat.jpg)
![The branching map](screenshots/2-map.jpg)

## How to play

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`.

- 🗺 **Choose your road** — a branching map of 8 rows (battles, elites,
  mysteries, rest sites, merchants, treasure) reconverging on the boss.
  Every run generates a new map; there is no way back down.
- ⚡ **Combat** — draw 5, spend 3 Energy. Click a card (or press `1`–`9`),
  then click a target. `Enter` ends the turn, `Esc` cancels. Mouse and
  touch both work.
- ⚔ **Read the intent** — the pill above each enemy is its next move
  (attack, block, buff, debuff, summon). Block the 20, ignore the 4.
- 🂠 **Build the deck** — 25 cards across commons, uncommons and rares:
  poison stacks, Strength multi-hits, Block engines, energy loops, exhaust
  tricks. Draft 1 of 3 after every fight, upgrade at rest sites, buy and
  *remove* cards at the merchant. A lean deck beats a fat one.
- 🏺 **Relics** — elites and treasure grant permanent run-changing relics
  (extra draw, thorn mail, a candle that refuses to let you die…).
- ☠ **The boss** — the Abbot of the Last Bell summons moths, hexes you
  Vulnerable, and enrages below half health.

Statuses: Vulnerable (+50% damage taken), Weak (−25% damage dealt), Poison
(ticks ignoring Block), Strength (+damage per hit), Block (resets each turn).

## Layout

```
game/index.html      page shell
game/style.css       the whole look: gradients, cards, map, arena
game/src/cards.js    card library, relics, reward rolls
game/src/enemies.js  bestiary + intent patterns
game/src/map.js      branching map generation
game/src/render.js   every screen as HTML (title/map/combat/reward/shop/…)
game/src/main.js     run state, combat engine, rooms, input, ?shot= scenes
game/src/audio.js    WebAudio synth sound effects
main.ts              hands game/ + screenshots/ to /output with a dossier
serve.ts             local static server for play-testing
screenshots/         1-combat (cover), 2-map, 3-reward, 4-boss
```

Screenshot scenes are reproducible in a browser: `?shot=combat&seed=7`,
`?shot=map&seed=7`, `?shot=reward&seed=7`, `?shot=boss&seed=7`
(see `shots.json`). Add any `?seed=<number>` to a normal run to replay the
same map and encounters — handy for comparing two deck builds fairly.

## Entry

Built for the make.fun bounty
[Make the best roguelike deckbuilder game](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600).
MIT licensed — see `LICENSE`.
