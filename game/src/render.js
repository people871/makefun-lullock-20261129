// Lullock — drawing. Everything on one canvas: the night sky, the
// moon wheel and its eight turning wedges, the dimming veil, the
// breathing ring and the quiet text. Low-contrast, soft, readable even
// as the scene dims: settled wedges glow so the puzzle never goes dark.
import { CONFIG, HINTS } from './config.js';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

// Buttons drawn on the canvas; main.js asks hitButton() what the
// pointer landed on. Coordinates are canvas pixels (1280x720).
export const BUTTONS = {
  begin: { x: 540, y: 478, w: 200, h: 56 },
  beginAgain: { x: 540, y: 596, w: 200, h: 52 },
  sound: { x: 1140, y: 22, w: 116, h: 36 },
  restart: { x: 1120, y: 664, w: 136, h: 32 },
};

export function hitButton(x, y, phase) {
  const inRect = (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  if (phase === 'title' && inRect(BUTTONS.begin)) return 'begin';
  if (phase !== 'title' && inRect(BUTTONS.sound)) return 'sound';
  if (phase !== 'title' && inRect(BUTTONS.restart)) return 'restart';
  if ((phase === 'breathing' || phase === 'done') && inRect(BUTTONS.beginAgain)) return 'begin-again';
  return null;
}

function hexLerp(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const mix = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${mix[0]}, ${mix[1]}, ${mix[2]})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStar4(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

export class LullockRender {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  draw(world, now, muted) {
    const ctx = this.ctx;
    const pal = CONFIG.palette;
    const dusk = world.duskSmooth;
    ctx.clearRect(0, 0, CONFIG.width, CONFIG.height);
    this.drawSky(ctx, pal, dusk, world, now);
    this.drawHills(ctx, pal, dusk);
    if (world.phase === 'title') {
      this.drawWheel(ctx, world, now, true);
      this.drawTitle(ctx, pal);
    } else {
      this.drawWheel(ctx, world, now, false);
      // Progress stars show only while the puzzle is in play: once
      // the breathing cue begins the moon is whole and they would
      // crowd the "Breathe in…" line.
      if (world.phase === 'playing') this.drawProgressStars(ctx, world);
      this.drawChrome(ctx, world, pal, muted);
      if (world.phase === 'breathing' || world.phase === 'done') {
        this.drawBreathing(ctx, world, pal);
      } else {
        this.drawHint(ctx, world, pal);
      }
    }
  }

  drawSky(ctx, pal, dusk, world, now) {
    const grad = ctx.createLinearGradient(0, 0, 0, CONFIG.height);
    grad.addColorStop(0, hexLerp(pal.skyTopEvening, pal.skyTopNight, dusk));
    grad.addColorStop(1, hexLerp(pal.skyBottomEvening, pal.skyBottomNight, dusk));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    // Stars come out as the sky darkens, then soften again at deep
    // night: bright enough to see, never glittering.
    for (const s of world.stars) {
      const tw = 0.65 + 0.35 * Math.sin(now * s.speed + s.twinkle);
      const alpha = (0.25 + 0.65 * dusk) * tw;
      ctx.globalAlpha = Math.max(0.08, Math.min(0.95, alpha));
      ctx.fillStyle = '#e8ecff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Slow clouds, faint against the sky.
    ctx.fillStyle = 'rgba(200, 210, 240, 0.10)';
    for (const c of world.clouds) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 90 * c.scale, 20 * c.scale, 0, 0, TAU);
      ctx.ellipse(c.x + 60 * c.scale, c.y + 8, 60 * c.scale, 15 * c.scale, 0, 0, TAU);
      ctx.fill();
    }

    // Fireflies belong to the early evening; they fade as dusk deepens.
    if (dusk < 0.95) {
      for (const f of world.fireflies) {
        const glow = (Math.sin(now * f.speed * 2 + f.phase) + 1) / 2;
        ctx.globalAlpha = (1 - dusk) * (0.25 + 0.55 * glow);
        ctx.fillStyle = '#e8d98a';
        ctx.beginPath();
        ctx.arc(f.x + Math.sin(now * 0.3 + f.phase) * 8, f.y, f.r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  drawHills(ctx, pal, dusk) {
    // Two low hills at the bottom of the sky, darker as night falls.
    ctx.fillStyle = hexLerp('#232c4d', '#070b18', dusk);
    ctx.beginPath();
    ctx.moveTo(0, CONFIG.height);
    ctx.lineTo(0, 640);
    ctx.quadraticCurveTo(320, 590, 640, 645);
    ctx.quadraticCurveTo(960, 690, 1280, 625);
    ctx.lineTo(1280, CONFIG.height);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hexLerp('#1a2340', '#05070f', dusk);
    ctx.beginPath();
    ctx.moveTo(0, CONFIG.height);
    ctx.lineTo(0, 680);
    ctx.quadraticCurveTo(400, 650, 800, 685);
    ctx.quadraticCurveTo(1050, 700, 1280, 672);
    ctx.lineTo(1280, CONFIG.height);
    ctx.closePath();
    ctx.fill();
  }

  drawWheel(ctx, world, now, faint) {
    const pal = CONFIG.palette;
    const { cx, cy, radius, innerRadius } = CONFIG.wheel;
    const dusk = world.duskSmooth;
    const dim = faint ? 0.45 : 1 - 0.30 * dusk;

    ctx.save();
    ctx.globalAlpha = dim;
    // A soft halo behind the wheel, warmest when the moon is whole.
    const halo = ctx.createRadialGradient(cx, cy, radius * 0.4, cx, cy, radius * 1.45);
    const haloAlpha = 0.10 + 0.22 * (world.settledCount / CONFIG.wheel.wedges);
    halo.addColorStop(0, `rgba(232, 200, 120, ${haloAlpha})`);
    halo.addColorStop(1, 'rgba(232, 200, 120, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.45, 0, TAU);
    ctx.fill();

    // The eight wedges. Each slice sits at its home slot; the
    // picture inside turns by its own offset from upright. The wedge
    // being held (or selected) is drawn last, on top, so a picture
    // mid-turn is never hidden under its neighbours.
    const order = world.wedges.map((_, i) => i);
    const top = world.dragging >= 0 ? world.dragging : world.selected;
    if (top >= 0) {
      order.splice(order.indexOf(top), 1);
      order.push(top);
    }
    for (const i of order) {
      const wedge = world.wedges[i];
      const angle = world.wedgeAngle(wedge) * DEG;
      const settled = wedge.settled;
      const glow = settled ? world.settledAt[i] : 0;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, -22.5 * DEG, 22.5 * DEG);
      ctx.closePath();
      // Settled wedges warm up; unturned ones stay a muted moon-cream.
      ctx.fillStyle = settled
        ? hexLerp(pal.moonCream, '#ffe9ad', glow)
        : (i % 2 === 0 ? '#e9dcbc' : '#dfd2ae');
      ctx.fill();
      ctx.save();
      ctx.clip();
      // The picture turns around its own centre (mid-radius, on the
      // slice's centreline) while the slice stays put. A small dot at
      // the slice's outer edge marks upright: the picture's "up"
      // points at the dot when it is home.
      const mid = (innerRadius + radius) / 2;
      ctx.translate(mid, 0);
      ctx.rotate(wedge.offset * DEG);
      ctx.translate(-mid, 0);
      this.drawMotif(ctx, wedge.motif, radius, innerRadius, now);
      ctx.restore();
      ctx.fillStyle = 'rgba(120, 100, 60, 0.45)';
      ctx.beginPath();
      ctx.arc(radius - 14, 0, 3, 0, TAU);
      ctx.fill();
      // Rim: gold and glowing once settled, a faint line before.
      ctx.strokeStyle = settled
        ? `rgba(232, 200, 120, ${0.35 + 0.55 * glow})`
        : pal.wedgeLine;
      ctx.lineWidth = settled ? 2.5 : 1;
      ctx.stroke();
      // The selected wedge gets a soft gold arc so the player can
      // always see which piece their hand is on.
      if (world.selected === i && !settled && world.phase === 'playing') {
        ctx.strokeStyle = 'rgba(232, 200, 120, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, radius - 4, -22.5 * DEG, 22.5 * DEG);
        ctx.stroke();
      }
      ctx.restore();
    }

    // The hub: a small sleeping face that wakes, gently, as pieces
    // settle — closed eyes, a soft glow, never a grin.
    const hubGlow = 0.25 + 0.65 * (world.settledCount / CONFIG.wheel.wedges);
    const hub = ctx.createRadialGradient(cx, cy, 4, cx, cy, innerRadius);
    hub.addColorStop(0, `rgba(255, 240, 200, ${0.55 * hubGlow + 0.2})`);
    hub.addColorStop(1, 'rgba(233, 220, 188, 0.9)');
    ctx.fillStyle = hub;
    ctx.beginPath();
    ctx.arc(cx, cy, innerRadius, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 100, 60, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx - 22, cy - 8, 12, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 22, cy - 8, 12, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + 16, 10, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
    ctx.restore();

    // The night veil over the wheel: the scene dims as dusk deepens,
    // but the settled gold still reads through it.
    if (dusk > 0.02 && !faint) {
      ctx.save();
      ctx.globalAlpha = dusk * 0.34;
      ctx.fillStyle = pal.veil;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Vignette: the edges of the whole scene darken with the night.
    if (dusk > 0.02) {
      const vig = ctx.createRadialGradient(cx, cy, 300, cx, cy, 720);
      vig.addColorStop(0, 'rgba(4, 6, 15, 0)');
      vig.addColorStop(1, `rgba(4, 6, 15, ${0.35 * dusk})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
    }
  }

  // One motif, drawn in the wedge's own frame: +x points outward from
  // the hub, the wedge spans -22.5 to +22.5 degrees around it, and
  // every picture's "up" points outward — the owl's ears, the pines'
  // tops, the little house's roof — so turning a picture upright
  // means pointing it at the rim. The motif is drawn around the
  // anchor (mid, 0); the renderer spins it by the wedge's offset.
  drawMotif(ctx, motif, radius, innerRadius, now) {
    const mid = (innerRadius + radius) / 2;
    ctx.strokeStyle = 'rgba(90, 74, 40, 0.55)';
    ctx.fillStyle = 'rgba(90, 74, 40, 0.75)';
    ctx.lineWidth = 2;
    switch (motif) {
      case 'closed-eye': {
        // The moon's sleeping eye, lying on its side: the lid curves
        // toward the hub and the lashes point at the rim.
        ctx.beginPath();
        ctx.arc(mid, 0, 30, 0.6 * Math.PI, 1.4 * Math.PI);
        ctx.stroke();
        for (let k = -1; k <= 1; k += 1) {
          ctx.beginPath();
          ctx.moveTo(mid + 26, k * 14);
          ctx.lineTo(mid + 34, k * 14 + 3);
          ctx.stroke();
        }
        break;
      }
      case 'star-cluster': {
        // A small constellation that gathers toward the rim: one
        // bright star at the outer end, smaller ones trailing in.
        ctx.fillStyle = 'rgba(120, 96, 40, 0.8)';
        const spots = [[mid - 26, -14], [mid - 12, 16], [mid - 2, -22], [mid + 8, 10], [mid + 26, 0]];
        for (const [x, y] of spots) drawStar4(ctx, x, y, 6);
        drawStar4(ctx, mid + 26, 0, 10);
        break;
      }
      case 'wind-cloud': {
        // A soft cloud with a wind swoosh curling toward the rim.
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.ellipse(mid - 8, 2, 42, 14, 0, 0, TAU);
        ctx.ellipse(mid - 28, 10, 26, 10, 0, 0, TAU);
        ctx.ellipse(mid + 18, -6, 24, 9, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(90, 74, 40, 0.5)';
        ctx.beginPath();
        ctx.moveTo(mid - 34, 22);
        ctx.quadraticCurveTo(mid, 30, mid + 30, 6);
        ctx.stroke();
        break;
      }
      case 'little-owl': {
        // A small owl, eyes closed, ears pointing at the rim, dozing.
        ctx.fillStyle = 'rgba(74, 62, 90, 0.85)';
        ctx.beginPath();
        ctx.ellipse(mid, 0, 34, 26, 0, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(mid + 24, -20);
        ctx.lineTo(mid + 38, -12);
        ctx.lineTo(mid + 26, -4);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(mid + 24, 20);
        ctx.lineTo(mid + 38, 12);
        ctx.lineTo(mid + 26, 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(246, 234, 208, 0.9)';
        ctx.beginPath();
        ctx.arc(mid + 10, -10, 6, 0.6 * Math.PI, 1.4 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(mid + 10, 10, 6, 0.6 * Math.PI, 1.4 * Math.PI);
        ctx.stroke();
        ctx.fillStyle = 'rgba(232, 200, 120, 0.9)';
        ctx.beginPath();
        ctx.moveTo(mid + 20, -4);
        ctx.lineTo(mid + 20, 4);
        ctx.lineTo(mid + 27, 0);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'pine-silhouette': {
        // Two pine trees, tops pointing at the rim.
        ctx.fillStyle = 'rgba(38, 58, 74, 0.9)';
        for (const [x, y, s] of [[mid - 4, -20, 1], [mid + 2, 22, 0.8]]) {
          ctx.beginPath();
          ctx.moveTo(x + 20 * s, y);
          ctx.lineTo(x - 14 * s, y - 18 * s);
          ctx.lineTo(x - 14 * s, y + 18 * s);
          ctx.closePath();
          ctx.fill();
          ctx.fillRect(x - 20 * s, y - 3 * s, 7 * s, 6 * s);
        }
        break;
      }
      case 'little-house': {
        // A tiny house: roof apex at the rim, a warm lit window.
        ctx.fillStyle = 'rgba(120, 96, 60, 0.85)';
        ctx.beginPath();
        ctx.moveTo(mid + 28, 0);
        ctx.lineTo(mid + 6, -20);
        ctx.lineTo(mid + 6, 20);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(mid - 16, -16, 22, 32);
        ctx.fillStyle = 'rgba(255, 214, 130, 0.95)';
        ctx.fillRect(mid - 10, -9, 10, 10);
        ctx.fillStyle = 'rgba(90, 74, 40, 0.7)';
        ctx.fillRect(mid - 10, 5, 8, 11);
        break;
      }
      case 'crescent-star': {
        // A crescent and its star, the star leading toward the rim.
        ctx.fillStyle = 'rgba(232, 200, 120, 0.95)';
        ctx.beginPath();
        ctx.arc(mid - 4, 0, 22, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#e9dcbc';
        ctx.beginPath();
        ctx.arc(mid + 6, -6, 19, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(120, 96, 40, 0.85)';
        drawStar4(ctx, mid + 30, -22, 7);
        break;
      }
      case 'shooting-star': {
        // A shooting star streaking toward the rim.
        ctx.fillStyle = 'rgba(232, 217, 138, 0.95)';
        ctx.beginPath();
        ctx.moveTo(mid - 32, 16);
        ctx.lineTo(mid + 18, -10);
        ctx.lineTo(mid + 14, -2);
        ctx.lineTo(mid - 28, 20);
        ctx.closePath();
        ctx.fill();
        drawStar4(ctx, mid + 26, -12, 9);
        ctx.fillStyle = 'rgba(232, 217, 138, 0.6)';
        drawStar4(ctx, mid - 8, 6, 4);
        break;
      }
      default:
        break;
    }
  }

  drawProgressStars(ctx, world) {
    // Eight small stars under the wheel: one lights gold per settled
    // piece. Progress, not a score — nothing is counted or timed.
    const y = 640;
    const gap = 34;
    const x0 = CONFIG.width / 2 - ((CONFIG.wheel.wedges - 1) * gap) / 2;
    for (let i = 0; i < CONFIG.wheel.wedges; i += 1) {
      const settled = world.wedges[i].settled;
      ctx.fillStyle = settled ? CONFIG.palette.starGold : 'rgba(160, 170, 210, 0.35)';
      drawStar4(ctx, x0 + i * gap, y, settled ? 9 : 7);
    }
  }

  drawChrome(ctx, world, pal, muted) {
    // Title, top left; sound and a fresh start, top right and left.
    ctx.fillStyle = pal.textSoft;
    ctx.font = '600 22px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('Lullock', 24, 52);
    ctx.font = '14px Georgia, serif';
    ctx.fillStyle = pal.textFaint;
    ctx.fillText('a bedtime puzzle', 24, 74);

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(232, 200, 120, 0.9)';
    ctx.font = '15px Georgia, serif';
    roundRect(ctx, BUTTONS.sound.x, BUTTONS.sound.y, BUTTONS.sound.w, BUTTONS.sound.h, 18);
    ctx.strokeStyle = 'rgba(232, 200, 120, 0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillText(muted ? 'Sound: off' : 'Sound: on', BUTTONS.sound.x + BUTTONS.sound.w / 2, BUTTONS.sound.y + 24);

    ctx.fillStyle = pal.textFaint;
    ctx.font = '15px Georgia, serif';
    if (world.phase !== 'done') {
      // In the done phase the "Begin again" pill carries this job.
      ctx.fillText('Begin again', BUTTONS.restart.x + BUTTONS.restart.w / 2, BUTTONS.restart.y + 24);
    }
    ctx.textAlign = 'left';
  }

  drawHint(ctx, world, pal) {
    ctx.fillStyle = pal.hint;
    ctx.font = 'italic 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.hint(), CONFIG.width / 2, 692);
    ctx.textAlign = 'left';
  }

  drawTitle(ctx, pal) {
    // The title screen: the name, the promise, one button, and how
    // to play in three short lines. The scrambled wheel glows faintly
    // behind it all.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f6ead0';
    ctx.font = '64px Georgia, serif';
    ctx.fillText('L U L L O C K', CONFIG.width / 2, 210);
    ctx.fillStyle = pal.textSoft;
    ctx.font = 'italic 21px Georgia, serif';
    ctx.fillText('the bedtime puzzle that dims you to sleep', CONFIG.width / 2, 248);

    ctx.fillStyle = '#e8c878';
    roundRect(ctx, BUTTONS.begin.x, BUTTONS.begin.y, BUTTONS.begin.w, BUTTONS.begin.h, 28);
    ctx.fill();
    ctx.fillStyle = '#241f10';
    ctx.font = '600 21px Georgia, serif';
    ctx.fillText('Begin', CONFIG.width / 2, BUTTONS.begin.y + 36);

    ctx.fillStyle = pal.hint;
    ctx.font = '17px Georgia, serif';
    ctx.fillText('Drag a picture to turn it, slowly, until it stands upright.', CONFIG.width / 2, 574);
    ctx.fillText('Each picture upright dims the night a little, and quiets the hum.', CONFIG.width / 2, 602);
    ctx.fillText('When the moon is whole, breathe with it. No score. No timer.', CONFIG.width / 2, 630);
    ctx.textAlign = 'left';
  }

  drawBreathing(ctx, world, pal) {
    // The closing cue: a soft ring that grows as you breathe in and
    // shrinks as you breathe out, three slow breaths, then rest.
    const { cx, cy, radius } = CONFIG.wheel;
    const { stage, p } = world.breathPhase();
    const ease = stage === 'in' ? p * p * (3 - 2 * p) : 1 - p * p * (3 - 2 * p);
    const ringR = radius * (0.55 + 0.5 * ease);
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.3 * ease;
    ctx.strokeStyle = '#f2d98c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 0.25 * (1 - ease * 0.5);
    ctx.beginPath();
    ctx.arc(cx, cy, ringR + 14, 0, TAU);
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'center';
    if (world.phase === 'breathing') {
      ctx.fillStyle = '#f6ead0';
      ctx.font = '34px Georgia, serif';
      ctx.fillText(stage === 'in' ? 'Breathe in…' : 'Breathe out…', CONFIG.width / 2, 668);
      // Three dots: one fills per breath.
      const breathNumber = Math.min(
        CONFIG.breath.breaths - 1,
        Math.floor(world.breathTime / (CONFIG.breath.inSeconds + CONFIG.breath.outSeconds)),
      );
      for (let i = 0; i < CONFIG.breath.breaths; i += 1) {
        ctx.fillStyle = i <= breathNumber ? '#f2d98c' : 'rgba(160, 170, 210, 0.4)';
        ctx.beginPath();
        ctx.arc(CONFIG.width / 2 - 28 + i * 28, 690, 5, 0, TAU);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#f6ead0';
      ctx.font = '34px Georgia, serif';
      ctx.fillText('Sleep well.', CONFIG.width / 2, 668);
      ctx.fillStyle = '#e8c878';
      roundRect(ctx, BUTTONS.beginAgain.x, BUTTONS.beginAgain.y, BUTTONS.beginAgain.w, BUTTONS.beginAgain.h, 26);
      ctx.fill();
      ctx.fillStyle = '#241f10';
      ctx.font = '600 19px Georgia, serif';
      ctx.fillText('Begin again', CONFIG.width / 2, BUTTONS.beginAgain.y + 34);
    }
    ctx.textAlign = 'left';
  }
}
