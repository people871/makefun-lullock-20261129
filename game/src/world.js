// Lullock — the puzzle itself: one slow rotating wheel of eight wedges.
// State only; drawing lives in render.js, sound in audio.js.
//
// A session: the wheel is scrambled, the player turns one wedge at a
// time until it settles home. Each settled wedge deepens the dusk a
// little and quiets the hum a little. When all eight are home the
// session closes on three slow breaths. There is no score, no timer,
// no fail state and no fast action anywhere in this file.
import { CONFIG, MOTIFS } from './config.js';
import { mulberry32, range } from './random.js';

const DEG = Math.PI / 180;
const WEDGE = 360 / CONFIG.wheel.wedges;

// Wrap an angle to (-180, 180].
export function wrapAngle(deg) {
  let d = deg % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

export class LullockWorld {
  constructor(seed = 1) {
    this.seed = seed;
    this.phase = 'title'; // title | playing | breathing | done
    this.wheelAngle = 0; // slow ambient drift of the whole wheel
    this.wedges = [];
    this.selected = -1; // selected wedge index, -1 = none
    this.dragging = -1; // wedge currently held by the pointer
    this.easing = -1; // wedge gliding to its nearest slot after release
    this.dragTarget = 0; // where the held wedge is being turned to
    this.grabDelta = 0; // pointer angle minus wedge angle at grab
    this.dusk = 0; // target dusk from settled count
    this.duskSmooth = 0; // the dusk the scene actually shows
    this.breathTime = 0; // seconds into the breathing cue
    this.breathIndex = -1; // which breath swell has sounded
    this.stars = []; // background stars, seeded
    this.fireflies = []; // fireflies that fade as dusk deepens
    this.clouds = []; // slow clouds crossing the sky
    this.settledAt = []; // per-wedge settle animation progress 0..1
    this.buildSky(seed);
    this.scramble(seed);
    this.phase = 'title';
  }

  buildSky(seed) {
    const rng = mulberry32(seed * 7919 + 13);
    this.stars = [];
    for (let i = 0; i < 110; i += 1) {
      this.stars.push({
        x: range(rng, 0, CONFIG.width),
        y: range(rng, 0, CONFIG.height),
        r: range(rng, 0.6, 1.9),
        twinkle: range(rng, 0, Math.PI * 2),
        speed: range(rng, 0.2, 0.7),
      });
    }
    this.fireflies = [];
    for (let i = 0; i < 14; i += 1) {
      this.fireflies.push({
        x: range(rng, 60, CONFIG.width - 60),
        y: range(rng, 420, CONFIG.height - 40),
        phase: range(rng, 0, Math.PI * 2),
        speed: range(rng, 0.15, 0.45),
        r: range(rng, 1.2, 2.4),
      });
    }
    this.clouds = [];
    for (let i = 0; i < 3; i += 1) {
      this.clouds.push({
        x: range(rng, 0, CONFIG.width),
        y: range(rng, 60, 240),
        speed: range(rng, 2.5, 5),
        scale: range(rng, 0.8, 1.5),
      });
    }
  }

  // Scramble the wheel: every picture turned away from upright by
  // whole slots (45 degrees each), so no picture starts upright and
  // every turn is a real turn. The slices themselves never move —
  // only the picture inside each slice turns — so any picture can
  // always be turned home: the puzzle can always be solved.
  scramble(seed) {
    const rng = mulberry32(seed * 104729 + 7);
    const turns = [-3, -2, -1, 1, 2, 3];
    this.wedges = MOTIFS.map((motif, i) => ({
      slot: i,
      motif,
      offset: turns[Math.floor(rng() * turns.length)] * WEDGE,
      settled: false,
    }));
    this.settledAt = this.wedges.map(() => 0);
    this.selected = -1;
    this.dragging = -1;
    this.easing = -1;
    this.dusk = 0;
    this.duskSmooth = 0;
    this.breathTime = 0;
    this.breathIndex = -1;
    // Note: scramble never sets the phase. The constructor leaves the
    // session on the title screen; restart() starts play.
  }

  get settledCount() {
    return this.wedges.filter((w) => w.settled).length;
  }

  get allSettled() {
    return this.settledCount === CONFIG.wheel.wedges;
  }

  // The absolute angle (degrees, around the wheel centre) at which a
  // wedge's slice sits: its home slot plus the wheel's drift. The
  // slices never move — only the picture inside each slice turns, by
  // the wedge's offset — so the wheel is always a whole disc.
  wedgeAngle(wedge) {
    return this.wheelAngle + wedge.slot * WEDGE;
  }

  // Which wedge, if any, sits under a point (canvas coordinates).
  // Returns -1 outside the wheel or inside the hub.
  wedgeAt(x, y) {
    const { cx, cy, radius, innerRadius } = CONFIG.wheel;
    const dx = x - cx;
    const dy = y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > radius || dist < innerRadius) return -1;
    const pointerDeg = (Math.atan2(dy, dx) / DEG + 360) % 360;
    for (let i = 0; i < this.wedges.length; i += 1) {
      const wedge = this.wedges[i];
      const start = (this.wedgeAngle(wedge) + 360) % 360;
      const rel = (pointerDeg - start + 360) % 360;
      if (rel < WEDGE) return i;
    }
    return -1;
  }

  // Begin a drag on a wedge: remember where the pointer grabbed it so
  // the piece follows the hand instead of jumping to it.
  grab(wedgeIndex, pointerDeg) {
    if (this.phase !== 'playing') return false;
    const wedge = this.wedges[wedgeIndex];
    if (!wedge || wedge.settled) return false;
    this.easing = -1;
    this.dragging = wedgeIndex;
    this.selected = wedgeIndex;
    this.grabDelta = wrapAngle(pointerDeg - this.wedgeAngle(wedge));
    this.dragTarget = wedge.offset;
    return true;
  }

  // The pointer moved while holding a wedge: aim the wedge at the
  // pointer, but the turn itself happens in update(), rate-limited.
  dragTo(pointerDeg) {
    if (this.dragging < 0) return;
    const wedge = this.wedges[this.dragging];
    const absolute = pointerDeg - this.grabDelta;
    this.dragTarget = wrapAngle(
      absolute - this.wheelAngle - wedge.slot * WEDGE,
    );
  }

  // Let go of a wedge: its picture glides gently to the nearest
  // whole slot and rests there, tilted until it is turned upright.
  // A wedge released within the snap of upright is left for
  // settleCheck to lock in place.
  release() {
    if (this.dragging >= 0) {
      const wedge = this.wedges[this.dragging];
      if (wedge && !wedge.settled && Math.abs(wedge.offset) >= CONFIG.wheel.snapDeg) {
        // Glide to the nearest whole slot and rest there, tilted
        // until it is turned upright. Slices never move, so no slot
        // is ever taken by another picture.
        this.easing = this.dragging;
        this.dragTarget = wrapAngle(Math.round(wedge.offset / WEDGE) * WEDGE);
      }
    }
    this.dragging = -1;
  }

  // Nudge the selected wedge with the keyboard: a slow, deliberate
  // turn, a few degrees at a time. Holding the key keeps turning,
  // still at the gentle capped pace. (The frame loop in input.js
  // drives held keys directly; this is the single-press path.)
  nudgeSelected(direction) {
    if (this.phase !== 'playing' || this.selected < 0) return;
    const wedge = this.wedges[this.selected];
    if (!wedge || wedge.settled) return;
    this.dragTarget = wedge.offset + direction * 3;
  }

  // Settle a wedge that has been turned home: ease it the last few
  // degrees and lock it. Returns true when a wedge just settled.
  settleCheck(onSettle) {
    let settledOne = false;
    for (let i = 0; i < this.wedges.length; i += 1) {
      const wedge = this.wedges[i];
      if (wedge.settled) continue;
      if (Math.abs(wedge.offset) < CONFIG.wheel.snapDeg && this.dragging !== i) {
        wedge.settled = true;
        wedge.offset = 0;
        this.dusk = this.settledCount / CONFIG.wheel.wedges;
        settledOne = true;
        if (onSettle) onSettle(i);
      }
    }
    return settledOne;
  }

  // Advance the world by dt seconds: the wheel's slow drift, the
  // held wedge's gentle turn, settle animations, the deepening dusk,
  // and the breathing cue once the moon is whole.
  update(dt, onSettle, onBreath) {
    // The wheel drifts at its gentle pace while the player is not
    // holding a piece, and rests once the moon is whole.
    if (this.phase === 'playing' && this.dragging < 0 && !this.allSettled) {
      this.wheelAngle = (this.wheelAngle + CONFIG.wheel.driftDegPerSec * dt) % 360;
    }

    // A held wedge turns toward where the hand points, but never
    // faster than the capped pace: the piece turns gently by design.
    if (this.dragging >= 0) {
      const wedge = this.wedges[this.dragging];
      const maxStep = CONFIG.wheel.maxTurnDegPerSec * dt;
      const diff = wrapAngle(this.dragTarget - wedge.offset);
      const step = Math.max(-maxStep, Math.min(maxStep, diff));
      wedge.offset += step;
    }

    // A released wedge glides to the nearest whole slot at the same
    // gentle pace, keeping the wheel a whole disc.
    if (this.easing >= 0) {
      const wedge = this.wedges[this.easing];
      const maxStep = CONFIG.wheel.maxTurnDegPerSec * dt;
      const diff = wrapAngle(this.dragTarget - wedge.offset);
      if (Math.abs(diff) < 0.5) {
        wedge.offset = this.dragTarget;
        this.easing = -1;
      } else {
        wedge.offset += Math.max(-maxStep, Math.min(maxStep, diff));
      }
    }

    // Settle animations ease a locking wedge the last degrees home.
    for (let i = 0; i < this.wedges.length; i += 1) {
      const wedge = this.wedges[i];
      if (wedge.settled && this.settledAt[i] < 1) {
        this.settledAt[i] = Math.min(1, this.settledAt[i] + dt / CONFIG.wheel.settleSeconds);
      }
    }

    this.settleCheck(onSettle);

    // Dusk deepens smoothly toward the settled count, never in jumps.
    const target = this.settledCount / CONFIG.wheel.wedges;
    this.dusk = target;
    const rate = CONFIG.dusk.smoothPerSec * dt;
    this.duskSmooth += Math.max(-rate, Math.min(rate, target - this.duskSmooth));

    // Clouds drift; stars and fireflies keep their own slow time.
    for (const cloud of this.clouds) {
      cloud.x += cloud.speed * dt;
      if (cloud.x > CONFIG.width + 160) cloud.x = -160;
    }

    if (this.allSettled && this.phase === 'playing') {
      this.phase = 'breathing';
      this.breathTime = 0;
      this.breathIndex = -1;
    }

    if (this.phase === 'breathing') {
      this.breathTime += dt;
      const { breaths, inSeconds, outSeconds } = CONFIG.breath;
      const breathLen = inSeconds + outSeconds;
      const total = breaths * breathLen;
      const breathNumber = Math.floor(this.breathTime / breathLen);
      if (breathNumber !== this.breathIndex && breathNumber < breaths) {
        this.breathIndex = breathNumber;
        if (onBreath) onBreath(breathLen);
      }
      if (this.breathTime >= total) this.phase = 'done';
    }
  }

  // 0..1 through the current breath: 0..0.5 is the inhale (the ring
  // grows), 0.5..1 is the exhale (the ring shrinks).
  breathPhase() {
    const { inSeconds, outSeconds } = CONFIG.breath;
    const len = inSeconds + outSeconds;
    const t = this.breathTime % len;
    if (t < inSeconds) return { stage: 'in', p: t / inSeconds };
    return { stage: 'out', p: (t - inSeconds) / outSeconds };
  }

  // The hint line for the current moment of the session.
  hint() {
    if (this.phase === 'breathing') return 'The moon is whole. Breathe with it.';
    if (this.phase === 'done') return 'Sleep well. Begin again whenever you like.';
    const n = this.settledCount;
    if (n === 0) return 'Turn a picture upright. The night will dim as you go.';
    if (n <= 3) return 'A picture stands upright. The sky is a little darker now.';
    if (n <= 5) return 'Half the moon is home. The hum is getting quieter.';
    return 'Almost there. One more picture, at your own pace.';
  }

  // Begin again: a fresh scramble, a fresh evening, straight into play.
  restart(seed) {
    this.seed = seed;
    this.buildSky(seed);
    this.scramble(seed);
    this.phase = 'playing';
  }
}
