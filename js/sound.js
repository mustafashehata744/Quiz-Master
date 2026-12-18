/**
 * ============================================
 * SOUND MANAGER
 * ============================================
 * Sound effects generated with the Web Audio API,
 * so no audio files are needed.
 *
 * Browsers only allow audio after a user gesture,
 * so call sounds.unlock() from the Start button click.
 */

class SoundManager {
  constructor() {
    this.ctx = null;
  }

  getContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  }

  unlock() {
    this.getContext();
  }

  playTone(frequency, startAfter, duration, type = "sine", volume = 0.15) {
    const ctx = this.getContext();
    if (!ctx) return;

    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const startTime = ctx.currentTime + startAfter;

    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration);
  }

  /** Happy two-note chime */
  correct() {
    this.playTone(660, 0, 0.12);
    this.playTone(880, 0.12, 0.22);
  }

  /** Low buzzer */
  wrong() {
    this.playTone(220, 0, 0.25, "sawtooth", 0.12);
    this.playTone(165, 0.2, 0.3, "sawtooth", 0.12);
  }
}

// One shared instance for the whole app
const sounds = new SoundManager();
export default sounds;
