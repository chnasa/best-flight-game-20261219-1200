// audio.js — procedural WebAudio: engine hum, ring chime, landing thump, stall warning. No files.
export function makeAudio() {
  let ctx = null, engine = null, muted = false;
  function ensure() {
    if (ctx || muted) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator(), gain = ctx.createGain(), filt = ctx.createBiquadFilter();
      osc.type = 'sawtooth'; filt.type = 'lowpass'; filt.frequency.value = 420; gain.gain.value = 0.0;
      osc.connect(filt).connect(gain).connect(ctx.destination); osc.start();
      engine = { osc, gain };
    } catch { ctx = null; }
  }
  function tone(freq, dur, type = 'sine', vol = 0.16, slide = 0) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; if (engine) engine.gain.gain.value = 0; return muted; },
    engine(throttle, speed) { if (engine && !muted) { engine.osc.frequency.value = 55 + throttle * 95 + speed * 0.35; engine.gain.gain.value = 0.025 + throttle * 0.05; } },
    ring() { tone(880, 0.35, 'sine', 0.18); setTimeout(() => tone(1318, 0.45, 'sine', 0.15), 90); },
    contract() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.16), i * 110)); },
    thump(hard) { tone(hard ? 70 : 110, 0.35, 'sine', 0.3, -50); },
    stall() { tone(1180, 0.16, 'square', 0.05); },
    eruption() { tone(48, 1.6, 'sawtooth', 0.3, 60); tone(96, 1.2, 'triangle', 0.2, -40); },
    crash() { tone(160, 0.9, 'sawtooth', 0.22, -130); },
  };
}
