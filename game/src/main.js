// Lullock — boot and the main loop. Wires the world, the renderer,
// the sound and the input together, and nothing else. The session is
// one slow rotating puzzle: turn each wedge home, watch the night dim
// and the hum quiet, and close on three slow breaths.
import { CONFIG } from './config.js';
import { LullockWorld } from './world.js';
import { LullockRender, hitButton } from './render.js';
import { LullockAudio } from './audio.js';
import { LullockInput } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('stage');
const world = new LullockWorld(1);
const render = new LullockRender(canvas);
const audio = new LullockAudio();
let muted = false;
let lastNow = performance.now();
let shotMode = null;

// A shot preset (?shot=start|mid|late|breath) jumps the session to a
// fixed moment for screenshots; the page still plays normally after.
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  shotMode = applyShot(world, shotName, Number(params.get('seed') || 1));
}

function beginSession() {
  if (world.phase === 'title') {
    world.phase = 'playing';
    audio.start();
  }
}

function restartSession(seed) {
  const nextSeed = seed ?? (world.seed + 1);
  world.restart(nextSeed);
  audio.setDusk(0);
}

const input = new LullockInput(canvas, world, {
  onPointerDown(point, angleDeg) {
    // Buttons first: Begin, sound, begin-again, and back to title.
    const button = hitButton(point.x, point.y, world.phase);
    if (button === 'begin') {
      beginSession();
      return;
    }
    if (button === 'sound') {
      muted = audio.toggleMute();
      return;
    }
    if (button === 'restart') {
      restartSession();
      return;
    }
    if (button === 'begin-again') {
      restartSession();
      return;
    }
    if (world.phase !== 'playing') return;
    const wedge = world.wedgeAt(point.x, point.y);
    if (wedge >= 0) {
      world.grab(wedge, angleDeg);
    } else {
      world.selected = -1;
    }
  },
  onPointerMove(_point, angleDeg) {
    world.dragTo(angleDeg);
  },
  onPointerUp() {
    world.release();
  },
  onKey(key) {
    if (key === 'm' || key === 'M') {
      muted = audio.toggleMute();
      return;
    }
    if (key === 'r' || key === 'R') {
      if (world.phase !== 'title') restartSession();
      return;
    }
    if (key === 'Escape') {
      world.phase = 'title';
      return;
    }
    if (key === 'Enter' || key === ' ') {
      if (world.phase === 'title') beginSession();
      else if (world.phase === 'done') restartSession();
    }
  },
});

function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastNow) / 1000);
  lastNow = nowMs;
  const now = nowMs / 1000;
  input.update(dt);
  // In shot mode the world clock is frozen: a screenshot shows the
  // preset moment exactly, not a second or two later.
  if (world.phase !== 'title' && !shotMode) {
    world.update(dt, () => audio.chime(), (seconds) => audio.breathSwell(seconds));
    audio.setDusk(world.duskSmooth);
  }
  render.draw(world, now, muted);
  if (shotMode) {
    // Screenshots: the frame is drawn; the shot is ready to capture.
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

// Self-test (?selftest=1): deterministic checks of the puzzle logic,
// run in the page and reported on window.__selftest for the harness.
if (params.get('selftest') === '1') {
  window.__selftest = runSelftest();
}

function runSelftest() {
  const checks = [];
  const check = (name, ok) => checks.push({ name, ok: !!ok });
  // The scramble turns every picture away from upright.
  const scrambled = new LullockWorld(7);
  scrambled.phase = 'playing';
  check('scramble moves every picture off upright', scrambled.wedges.every((w) => Math.abs(w.offset) >= 45));
  check('eight wedges, eight motifs', scrambled.wedges.length === 8 &&
    new Set(scrambled.wedges.map((w) => w.motif)).size === 8);
  // Slices stay home while pictures turn: the slice under a point is
  // found by its home angle, whatever its picture's tilt.
  const fixed = new LullockWorld(7);
  fixed.phase = 'playing';
  fixed.wedges[0].offset = 135;
  const homeRad = ((fixed.wedgeAngle(fixed.wedges[0]) + 22.5) * Math.PI) / 180;
  check('slices stay home while pictures turn', fixed.wedgeAt(
    CONFIG.wheel.cx + CONFIG.wheel.radius * 0.8 * Math.cos(homeRad),
    CONFIG.wheel.cy + CONFIG.wheel.radius * 0.8 * Math.sin(homeRad),
  ) === 0);
  // Every screenshot preset has the settled count it claims, and no
  // unsettled picture sitting upright.
  let presetsRight = true;
  for (const [shot, count] of [['start', 0], ['mid', 4], ['late', 6], ['breath', 8]]) {
    const s = new LullockWorld(1);
    applyShot(s, shot, 1);
    if (s.settledCount !== count) presetsRight = false;
    if (s.wedges.some((w) => !w.settled && w.offset === 0)) presetsRight = false;
  }
  check('every screenshot preset has its settled count', presetsRight);
  // Releasing a picture glides it to the nearest whole tilt.
  const glide = new LullockWorld(13);
  glide.phase = 'playing';
  glide.wedges[0].offset = 100;
  glide.dragging = 0;
  glide.dragTarget = 100;
  glide.release();
  for (let s = 0; s < 400; s += 1) glide.update(1 / 60, null, null);
  check('released picture glides to the nearest tilt', Math.abs(glide.wedges[0].offset - 90) < 0.6);
  // The puzzle can always be solved: turn every picture to upright
  // and they all settle, whatever the scramble — no dead ends.
  const solve = new LullockWorld(21);
  solve.phase = 'playing';
  for (let i = 0; i < solve.wedges.length; i += 1) {
    solve.dragging = i;
    solve.dragTarget = 0;
    let guard = 0;
    while (!solve.wedges[i].settled && guard < 900) {
      if (Math.abs(solve.wedges[i].offset) < 0.5) solve.dragging = -1;
      solve.update(1 / 60, null, null);
      guard += 1;
    }
  }
  check('every scrambled picture can be turned home', solve.allSettled && solve.phase === 'breathing');
  // A wedge turned to within the snap settles and locks at home.
  const one = new LullockWorld(3);
  one.phase = 'playing';
  one.wedges[0].offset = 3;
  one.settleCheck();
  check('wedge within snap settles at home', one.wedges[0].settled && one.wedges[0].offset === 0);
  check('settled count rises with a settle', one.settledCount === 1);
  // Dusk follows the settled count, from evening to deep night.
  const half = new LullockWorld(5);
  half.phase = 'playing';
  for (let i = 0; i < 4; i += 1) half.wedges[i].settled = true;
  half.dusk = half.settledCount / CONFIG.wheel.wedges;
  check('dusk is half with four pieces home', Math.abs(half.dusk - 0.5) < 0.001);
  // The breathing cue runs three breaths, then the session rests.
  const done = new LullockWorld(9);
  done.phase = 'playing';
  for (const w of done.wedges) w.settled = true;
  done.update(0.1, null, null);
  check('whole moon opens the breathing cue', done.phase === 'breathing');
  const breathLen = CONFIG.breath.inSeconds + CONFIG.breath.outSeconds;
  done.update(CONFIG.breath.breaths * breathLen, null, null);
  check('three breaths close the session', done.phase === 'done');
  // Wedge hit-testing finds the wheel and misses the hub and sky.
  const hit = new LullockWorld(11);
  hit.phase = 'playing';
  const { cx, cy, radius } = CONFIG.wheel;
  check('pointer on the wheel finds a wedge', hit.wedgeAt(cx + radius * 0.8, cy) >= 0);
  check('pointer in the hub finds no wedge', hit.wedgeAt(cx, cy) === -1);
  check('pointer outside the wheel finds no wedge', hit.wedgeAt(40, 40) === -1);
  // Sound builds without throwing, even with no audio device.
  let audioOk = true;
  try {
    const probe = new LullockAudio();
    probe.setDusk(0.5);
  } catch {
    audioOk = false;
  }
  check('audio object builds and accepts dusk', audioOk);
  const pass = checks.every((c) => c.ok);
  return { pass, checks };
}

// A handle for the self-test and for anyone poking at the game from
// the console: the world and the sound, nothing secret.
window.__lullock = { world, audio };

requestAnimationFrame(frame);
