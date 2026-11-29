// Lullock — sound, synthesised live with WebAudio. No audio files.
// A low hum under the whole session, a soft bell when a piece settles,
// a slow swell that follows the breathing cue. The hum quiets as the
// scene dims: volume is a function of dusk, never of a timer or score.
import { CONFIG } from './config.js';

const TWO_PI = Math.PI * 2;

export class LullockAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.humGain = null;
    this.humOscA = null;
    this.humOscB = null;
    this.muted = false;
    this.started = false;
    // available is false in a headless run with no audio device; the
    // game plays on silently instead of throwing.
    this.available = typeof window !== 'undefined' && (
      typeof window.AudioContext === 'function' ||
      typeof window.webkitAudioContext === 'function'
    );
  }

  // Called from the player's first gesture (Begin). Browsers only let
  // audio start after a gesture, so the hum begins here, quietly.
  start() {
    if (this.started || !this.available) return false;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);

      // The hum: two low sines a fifth apart, through a gentle
      // low-pass, breathing slowly on a 12-second LFO.
      this.humGain = this.ctx.createGain();
      this.humGain.gain.value = CONFIG.audio.humStartGain;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      this.humOscA = this.ctx.createOscillator();
      this.humOscA.type = 'sine';
      this.humOscA.frequency.value = 110;
      this.humOscB = this.ctx.createOscillator();
      this.humOscB.type = 'sine';
      this.humOscB.frequency.value = 164.81;
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 1 / 12;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 0.03;
      lfo.connect(lfoGain);
      lfoGain.connect(this.humGain.gain);
      this.humOscA.connect(filter);
      this.humOscB.connect(filter);
      filter.connect(this.humGain);
      this.humGain.connect(this.master);
      this.humOscA.start();
      this.humOscB.start();
      lfo.start();
      this.started = true;
      return true;
    } catch {
      this.available = false;
      return false;
    }
  }

  // dusk 0..1: the hum fades from its evening level to a whisper.
  setDusk(dusk) {
    if (!this.started || !this.humGain) return;
    const a = CONFIG.audio;
    const target = a.humStartGain + (a.humEndGain - a.humStartGain) * dusk;
    this.humGain.gain.setTargetAtTime(target, this.ctx.currentTime, 1.2);
  }

  // A soft bell when a piece settles home: a high sine and its fifth,
  // fading over a second and a half. Never loud, never sharp.
  chime() {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(CONFIG.audio.chimeGain, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
    gain.connect(this.master);
    for (const [freq, level] of [[880, 1], [1318.5, 0.4]]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.value = level;
      osc.connect(g);
      g.connect(gain);
      osc.start(now);
      osc.stop(now + 1.7);
    }
  }

  // A slow swell that follows one breath: rises on the inhale, falls
  // on the exhale. Called once per breath phase with its duration.
  breathSwell(seconds) {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(CONFIG.audio.breathGain, now + seconds / 2);
    gain.gain.linearRampToValueAtTime(0, now + seconds);
    gain.connect(this.master);
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 432;
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + seconds + 0.05);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.1);
    }
    return this.muted;
  }
}
