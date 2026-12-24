# Ash Harbor

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/dchronos/ash-harbor/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/dchronos/ash-harbor/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

**Ash Harbor** is a night fishing harbor of three islands linked by shallows. You are the harbor warden in a cream coat with a copper lantern. Walk the lamp quay, cross the channel by skiff, and light the three beacons at the quay, the broken bell tower and the kelp market before the tide gate opens at dawn.

An original open world drawn entirely in Canvas 2D with WebAudio sound. No network, no build step, no external assets.

## Play

Serve the `game/` folder with any static server, for example:

```sh
node serve.ts --port 8143
```

Then open `http://localhost:8143/game/`.

- **WASD / arrow keys** — walk or row the skiff
- **E** — light a dark beacon
- **F** — board the skiff at a dock, or land at a dock
- **M** — open the harbor chart

## Screenshots

The four screenshots are staged with `?shot=cover`, `?shot=map`, `?shot=boat` and `?shot=task`.

## Hand in

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```
