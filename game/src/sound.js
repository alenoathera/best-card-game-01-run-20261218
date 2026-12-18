/**
 * Procedural WebAudio sound effects — no external audio files or network calls.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch {
          return null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, duration, type = 'sine', gainPeak = 0.08, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playSelect() {
    this.tone(420, 0.07, 'triangle', 0.05);
  }

  playDeal() {
    this.tone(260, 0.06, 'sine', 0.04, 0);
    this.tone(330, 0.06, 'sine', 0.04, 0.05);
  }

  playCardSnap() {
    this.tone(155, 0.11, 'triangle', 0.11, 0);
    this.tone(587.33, 0.16, 'sine', 0.06, 0.03);
  }

  playCombo() {
    this.tone(523.25, 0.18, 'sine', 0.08, 0);
    this.tone(659.25, 0.22, 'sine', 0.08, 0.07);
    this.tone(783.99, 0.28, 'triangle', 0.08, 0.14);
  }

  playClash(playerAdvantage) {
    this.tone(98, 0.22, 'triangle', 0.14, 0);
    if (playerAdvantage >= 0) {
      this.tone(440, 0.2, 'sine', 0.07, 0.08);
    } else {
      this.tone(196, 0.24, 'sawtooth', 0.05, 0.08);
    }
  }

  playWin() {
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => this.tone(n, 0.32, 'triangle', 0.09, idx * 0.09));
  }

  playLoss() {
    const notes = [329.63, 293.66, 246.94, 196.0];
    notes.forEach((n, idx) => this.tone(n, 0.36, 'sine', 0.08, idx * 0.11));
  }
}

export const sound = new SoundEngine();
