export function createAudio() {
  let ctx = null;
  let muted = false;
  let windGain = null;
  let roverOsc = null;
  let roverGain = null;
  let stepAccum = 0;

  function ensureContext() {
    if (ctx || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      ctx = new AudioCtx();
      // Subtle ambient wind noise
      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const out = noiseBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufSize; i++) {
        const w = Math.random() * 2 - 1;
        out[i] = (last + 0.03 * w) / 1.03;
        last = out[i];
      }
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 0.8;

      windGain = ctx.createGain();
      windGain.gain.value = 0.025;
      windSrc.connect(filter).connect(windGain).connect(ctx.destination);
      windSrc.start();

      // Rover electric hum
      roverOsc = ctx.createOscillator();
      roverOsc.type = 'triangle';
      roverOsc.frequency.value = 65;
      roverGain = ctx.createGain();
      roverGain.gain.value = 0;
      roverOsc.connect(roverGain).connect(ctx.destination);
      roverOsc.start();
    } catch {
      ctx = null;
    }
  }

  function playTone(freq, duration, type = 'sine', gainVal = 0.12, delay = 0) {
    if (muted || !ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(gainVal, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  return {
    unlock() {
      ensureContext();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      if (windGain && ctx) windGain.gain.value = muted ? 0 : 0.025;
      if (roverGain && ctx && muted) roverGain.gain.value = 0;
      return muted;
    },
    isMuted() {
      return muted;
    },
    playDiscover() {
      playTone(392, 0.35, 'triangle', 0.1, 0);
      playTone(493.88, 0.4, 'triangle', 0.1, 0.1);
      playTone(587.33, 0.6, 'sine', 0.12, 0.2);
    },
    playBeaconLit() {
      playTone(261.63, 0.7, 'sawtooth', 0.06, 0);
      playTone(392, 0.8, 'triangle', 0.12, 0.08);
      playTone(523.25, 0.9, 'sine', 0.13, 0.18);
      playTone(783.99, 1.1, 'sine', 0.1, 0.3);
    },
    playChime() {
      playTone(659.25, 0.25, 'sine', 0.11, 0);
      playTone(880, 0.35, 'sine', 0.1, 0.08);
    },
    playSwitch() {
      playTone(180, 0.12, 'square', 0.05, 0);
      playTone(260, 0.14, 'triangle', 0.07, 0.04);
    },
    update(dt, onFoot, speed, onGround) {
      if (!ctx || muted) return;
      if (roverGain && roverOsc) {
        if (!onFoot) {
          const norm = Math.min(1, Math.abs(speed) / 42);
          roverOsc.frequency.setTargetAtTime(58 + norm * 145, ctx.currentTime, 0.08);
          roverGain.gain.setTargetAtTime(0.015 + norm * 0.055, ctx.currentTime, 0.08);
        } else {
          roverGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
        }
      }
      if (onFoot && onGround && speed > 2) {
        stepAccum += dt * (speed > 15 ? 3.4 : 2.2);
        if (stepAccum >= 1) {
          stepAccum = 0;
          playTone(95 + Math.random() * 25, 0.07, 'triangle', 0.035);
        }
      }
    },
  };
}
