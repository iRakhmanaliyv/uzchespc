class SoundManager {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.12, slideToFreq?: number) {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideToFreq) {
        osc.frequency.exponentialRampToValueAtTime(slideToFreq, ctx.currentTime + duration);
      }

      gain.gain.setValueAtTime(gainVal, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Ignore audio failures when blocked by browser autoplay
    }
  }

  move() {
    this.playTone(220, 0.065, 'triangle', 0.14, 140);
  }

  capture() {
    this.playTone(340, 0.08, 'sawtooth', 0.12, 110);
  }

  check() {
    this.playTone(540, 0.12, 'triangle', 0.14, 420);
  }

  success() {
    this.playTone(523.25, 0.12, 'sine', 0.12);
    setTimeout(() => this.playTone(659.25, 0.16, 'sine', 0.12), 90);
    setTimeout(() => this.playTone(783.99, 0.24, 'sine', 0.13), 180);
  }

  error() {
    this.playTone(190, 0.15, 'sawtooth', 0.1, 130);
  }

  clockPress() {
    this.playTone(620, 0.04, 'sine', 0.09, 480);
  }

  gameOver() {
    this.playTone(440, 0.16, 'triangle', 0.13);
    setTimeout(() => this.playTone(392, 0.26, 'triangle', 0.12), 140);
  }
}

export const sound = new SoundManager();
