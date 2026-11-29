# Lullock — the bedtime puzzle that dims you to sleep

[![make.fun](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![rank](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/people871/makefun-lullock-20261129/rank.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![reward](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/people871/makefun-lullock-20261129/reward.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)

**Lullock** is an original bedtime puzzle for an adult who plays to switch off. One session is one slow rotating puzzle: eight pictures around a moon wheel — a sleeping eye, a constellation, a drifting cloud, a dozing owl, pine trees, a tiny house, a crescent and its star, a shooting star — each turned on its side. Turn each picture upright, slowly, and the moon becomes whole.

As pictures settle upright, the scene gradually dims and the sound gradually quiets: the evening sky deepens into night, the fireflies fade, the stars come out, and the low hum falls to a whisper. When the moon is whole, the session closes on three slow breaths — a ring that grows as you breathe in and shrinks as you breathe out — and then rests on "Sleep well."

There is no score, no timer, no fail state and no fast action. Nothing is counted, nothing is timed, nothing can be lost.

## How to play

- **Drag a picture** to turn it. It turns at a gentle pace, however hard you drag — the piece turns slowly by design. Let go and it glides to the nearest tilt.
- **Click a picture** to select it, then use **← →** to turn it a few degrees at a time.
- A picture within a few degrees of upright eases upright on its own and settles with a soft bell. A small gold star lights under the moon for each picture home. A small dot at each slice's rim marks upright: point the picture at the dot.
- **R** begins again with a fresh scramble. **M** mutes. **Esc** returns to the title.

## How to run it (offline, no build step)

```sh
node serve.ts
# open http://localhost:8080 — drag a piece, settle it home, breathe
```

The game is vanilla JavaScript ES modules under `game/` — no dependencies, no network requests, no assets. All art is drawn on the canvas and all sound is synthesised live with WebAudio: a low hum, soft settle bells, and a slow breath swell.

## Files

| File | Job |
|---|---|
| `game/index.html` | Page shell: the 1280×720 canvas, loads `src/main.js` |
| `game/style.css` | Page shell styling only |
| `game/src/config.js` | Tuning numbers, palette, motifs, hint lines |
| `game/src/random.js` | Seeded RNG (deterministic screenshots) |
| `game/src/world.js` | Puzzle state: wedges, scramble, settle, dusk, breathing |
| `game/src/input.js` | Pointer + keyboard input |
| `game/src/render.js` | All canvas drawing: sky, wheel, motifs, breathing ring |
| `game/src/audio.js` | Synthesised WebAudio: hum, chimes, breath swell |
| `game/src/main.js` | Boot, main loop, self-test |
| `game/src/shots.js` | Screenshot presets (`?shot=start\|mid\|late\|breath`) |
| `main.ts` | Hand-in program: copies `game/` + `screenshots/` to `/output`, writes `dossier.json` |
| `vendor/makefun-game.ts` | make.fun dossier library, unchanged from the kit |
| `serve.ts` | Tiny static server for local play (kit file) |
