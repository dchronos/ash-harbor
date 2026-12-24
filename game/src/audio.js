// All sound is synthesized with WebAudio: a low tide wash under everything, a bell-like
// chime when a beacon catches, a splash when the skiff pushes off, and a warm dawn chord.

let audioCtx = null;
let master = null;
let ambientStarted = false;
let muted = false;

function ensureContext() {
  if (audioCtx) return audioCtx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    audioCtx = new AC();
    master = audioCtx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(audioCtx.destination);
  } catch {
    audioCtx = null;
  }
  return audioCtx;
}

export function unlockAudio() {
  const ctx = ensureContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  if (!ambientStarted) startAmbient(ctx);
}

function startAmbient(ctx) {
  ambientStarted = true;
  const seconds = 2;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.97 + white * 0.03;
    data[i] = last * 1.7;
  }
  const wash = ctx.createBufferSource();
  wash.buffer = buffer;
  wash.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  const washGain = ctx.createGain();
  washGain.gain.value = 0.16;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.11;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.05;
  lfo.connect(lfoGain).connect(washGain.gain);
  wash.connect(filter).connect(washGain).connect(master);
  wash.start();
  lfo.start();

  for (const [freq, level] of [[82, 0.035], [123, 0.022], [164.8, 0.012]]) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = level;
    osc.connect(g).connect(master);
    osc.start();
  }
}

function tone(freq, start, duration, type = 'sine', peak = 0.18) {
  const ctx = audioCtx;
  if (!ctx || !master) return;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const g = ctx.createGain();
  const t0 = ctx.currentTime + start;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + 0.025);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

export function sfxBeacon(third = false) {
  if (!ensureContext()) return;
  const notes = third ? [392, 523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, i) => {
    tone(n, i * 0.11, 1.5, 'triangle', 0.12);
    tone(n * 2, i * 0.11 + 0.02, 0.9, 'sine', 0.045);
  });
}

export function sfxSplash() {
  const ctx = ensureContext();
  if (!ctx || !master) return;
  const len = Math.floor(ctx.sampleRate * 0.35);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const env = Math.pow(1 - i / len, 2.2);
    data[i] = (Math.random() * 2 - 1) * env * 0.5;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 950;
  filter.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.value = 0.3;
  src.connect(filter).connect(g).connect(master);
  src.start();
}

export function sfxStep(surface = 'wood') {
  if (!ensureContext()) return;
  tone(surface === 'wood' ? 190 : 130, 0, 0.08, 'triangle', 0.035);
}

export function sfxWin() {
  if (!ensureContext()) return;
  const chord = [261.63, 329.63, 392, 523.25, 659.25];
  chord.forEach((n, i) => {
    tone(n, i * 0.07, 2.6, 'sine', 0.09);
    tone(n * 0.5, i * 0.07, 2.8, 'triangle', 0.04);
  });
}

export function sfxClick() {
  if (!ensureContext()) return;
  tone(680, 0, 0.08, 'triangle', 0.07);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.55;
  return muted;
}

export function isMuted() {
  return muted;
}
