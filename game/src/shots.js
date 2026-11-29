// Lullock — screenshot presets. ?shot=<name>&seed=<n> jumps the
// session to one fixed moment so a screenshot shows the session as it
// goes: near its start, dimmed later on, and the closing breathing
// cue. The page still plays normally afterwards; a shot only sets the
// starting state, it never edits the game.
//
// A preset sets the first `count` pictures upright and tilts the rest
// by whole slots. The slices never move, so the wheel is always a
// whole disc whatever the preset does.
import { CONFIG } from './config.js';
import { mulberry32 } from './random.js';

const WEDGE = 360 / CONFIG.wheel.wedges;

function arrange(world, count, seed) {
  const rng = mulberry32(seed * 31337 + 5);
  const turns = [-3, -2, -1, 1, 2, 3];
  world.wedges.forEach((w, i) => {
    if (i < count) {
      w.settled = true;
      w.offset = 0;
      world.settledAt[i] = 1;
    } else {
      w.settled = false;
      w.offset = turns[Math.floor(rng() * turns.length)] * WEDGE;
    }
  });
  world.dusk = world.settledCount / CONFIG.wheel.wedges;
  world.duskSmooth = world.dusk;
}

export function applyShot(world, name, seed) {
  world.restart(seed || 1);
  world.phase = 'playing';
  if (name === 'start') {
    // Near the start: evening sky, no picture upright yet.
    world.wheelAngle = 18;
  } else if (name === 'mid') {
    // Mid-session: half the pictures upright, the sky half-dimmed,
    // the hum half-quieted — the busiest, most representative moment.
    arrange(world, 4, seed || 1);
    world.selected = 5;
    world.wheelAngle = 62;
  } else if (name === 'late') {
    // Late: six pictures upright, deep night, the last two each one
    // tilt from upright.
    arrange(world, 6, seed || 1);
    world.wedges[6].offset = 45;
    world.wedges[7].offset = -45;
    world.selected = 7;
    world.wheelAngle = 110;
  } else if (name === 'breath') {
    // The closing cue: the moon whole, the ring grown on the first
    // inhale, "Breathe in…" on the screen.
    arrange(world, 8, seed || 1);
    world.phase = 'breathing';
    world.breathTime = CONFIG.breath.inSeconds * 0.9;
    world.breathIndex = 0;
  } else {
    world.wheelAngle = 18;
  }
  return name;
}
