// Lullock — input: pointer and keyboard, kept deliberately small.
// Mouse and keyboard both play: drag a wedge to turn it, click to
// select, arrow keys to turn the selected wedge slowly, R to begin
// again, M to mute, Esc back to the title. Nothing here hurries.
import { CONFIG } from './config.js';
import { wrapAngle } from './world.js';

const DEG = Math.PI / 180;

export class LullockInput {
  constructor(canvas, world, hooks) {
    this.canvas = canvas;
    this.world = world;
    this.hooks = hooks; // { onBegin, onRestart, onMute, onTitle, onSettleSound }
    this.keysHeld = new Set();
    this.pointerDown = false;
    this.keyboardTurning = false;
    this.attach();
  }

  canvasPoint(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (CONFIG.width / rect.width),
      y: (event.clientY - rect.top) * (CONFIG.height / rect.height),
    };
  }

  pointerAngle(point) {
    const { cx, cy } = CONFIG.wheel;
    return (Math.atan2(point.y - cy, point.x - cx) / DEG + 360) % 360;
  }

  attach() {
    this.canvas.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      const point = this.canvasPoint(event);
      this.pointerDown = true;
      this.hooks.onPointerDown(point, this.pointerAngle(point));
    });
    window.addEventListener('pointermove', (event) => {
      if (!this.pointerDown) return;
      const point = this.canvasPoint(event);
      this.hooks.onPointerMove(point, this.pointerAngle(point));
    });
    window.addEventListener('pointerup', () => {
      if (!this.pointerDown) return;
      this.pointerDown = false;
      this.hooks.onPointerUp();
    });
    window.addEventListener('keydown', (event) => {
      if (event.repeat && event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      this.keysHeld.add(event.key);
      this.hooks.onKey(event.key);
    });
    window.addEventListener('keyup', (event) => {
      this.keysHeld.delete(event.key);
    });
    // If the pointer leaves the window mid-drag, let the piece go.
    window.addEventListener('blur', () => {
      this.pointerDown = false;
      this.keysHeld.clear();
      this.hooks.onPointerUp();
    });
  }

  // Held arrow keys keep turning the selected wedge at the gentle
  // capped pace; called once per frame from the main loop.
  update(dt) {
    if (this.world.phase !== 'playing') return;
    const left = this.keysHeld.has('ArrowLeft');
    const right = this.keysHeld.has('ArrowRight');
    if (left === right) {
      // No arrow held: let go of a wedge the keyboard was turning.
      if (this.keyboardTurning) {
        this.keyboardTurning = false;
        this.world.release();
      }
      return;
    }
    const direction = left ? -1 : 1;
    // A held key turns the wedge by small steps each frame, which the
    // world's rate limit keeps gentle.
    const wedge = this.world.wedges[this.world.selected];
    if (!wedge || wedge.settled) return;
    if (!this.keyboardTurning) {
      // Take hold the way a pointer grab does, without a jump.
      this.keyboardTurning = true;
      this.world.dragging = this.world.selected;
      this.world.dragTarget = wedge.offset;
    }
    this.world.dragTarget = wrapAngle(
      this.world.dragTarget + direction * CONFIG.wheel.maxTurnDegPerSec * dt * 0.9,
    );
  }
}
