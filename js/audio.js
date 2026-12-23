// Soft, magical sound design – synthesised with Web Audio (no audio files).
// Bell-like tones with a gentle attack, a little reverb, nothing harsh.
let ctx = null, master = null, dry = null, wet = null, sfxBus = null, musicBus = null;
let musicOn = false, soundOn = true, musicTimer = null, mood = 'day';

function makeImpulse(seconds = 2.2) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  return buf;
}

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
    const verb = ctx.createConvolver(); verb.buffer = makeImpulse();
    wet = ctx.createGain(); wet.gain.value = 0.28; verb.connect(wet); wet.connect(master);
    dry = ctx.createGain(); dry.gain.value = 1; dry.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.5; sfxBus.connect(dry); sfxBus.connect(verb);
    musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(dry); musicBus.connect(verb);
  }
  if (ctx.state !== 'running') ctx.resume(); // iOS also reports 'interrupted'
  if (musicOn && !musicTimer) startMusic();
}
export function setSound(on) { soundOn = on; }
export function setMusic(on) { musicOn = on; if (!ctx) return; on ? startMusic() : stopMusic(); }
export function setTheme(t) { mood = t; }
export function suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); }
export function resume() { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); }

// a soft bell: fundamental + two inharmonic partials, smooth envelope, low-passed
function bell(freq, { vol = 0.2, dur = 1.0, when = 0, bus = null, bright = 1 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const out = ctx.createGain(); out.gain.value = 1;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(9000, freq * 4 * bright); lp.Q.value = 0.3;
  out.connect(lp); lp.connect(bus || sfxBus);
  [[1, 1], [2.0, 0.28], [2.76, 0.12 * bright], [5.4, 0.04 * bright]].forEach(([ratio, amp]) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq * ratio;
    const d = dur / Math.sqrt(ratio);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * amp, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05);
  });
}

function pad(freq, { vol = 0.05, dur = 3, when = 0, bus = null, attack = 0.6 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.connect(bus || sfxBus);
  [0, 7, -5].forEach((cents, k) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = k === 0 ? 'triangle' : 'sine'; o.frequency.value = freq; o.detune.value = cents;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol / (k + 1), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(lp); o.start(t); o.stop(t + dur + 0.05);
  });
}

function air(dur = 0.3, { vol = 0.06, freq = 1800, when = 0, attack = 0.04 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); s.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq * 0.6, t); f.frequency.linearRampToValueAtTime(freq, t + dur); f.Q.value = 0.9;
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t);
}

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36];
const hz = (semi, base = 523.25) => base * Math.pow(2, semi / 12);
const on = () => soundOn && ctx;

export const sfx = {
  play(streak = 1) {
    if (!on()) return;
    const s = PENTA[Math.min(streak - 1, PENTA.length - 1)];
    bell(hz(s), { vol: 0.17, dur: 0.9 });
    air(0.12, { vol: 0.025, freq: 5000, attack: 0.01 });
  },
  draw() { if (!on()) return; air(0.32, { vol: 0.07, freq: 1400 }); bell(hz(-12), { vol: 0.05, dur: 0.5, bright: 0.4 }); },
  flip() { if (!on()) return; air(0.08, { vol: 0.03, freq: 3500, attack: 0.01 }); },
  miss() { if (!on()) return; bell(hz(-17), { vol: 0.12, dur: 0.35, bright: 0.3 }); bell(hz(-18), { vol: 0.08, dur: 0.35, bright: 0.3, when: 0.06 }); },
  click() { if (!on()) return; bell(hz(12), { vol: 0.05, dur: 0.25, bright: 0.6 }); },
  open() { if (!on()) return; [0, 4, 7, 12].forEach((s, i) => bell(hz(s + 12), { vol: 0.07, dur: 0.7, when: i * 0.05 })); air(0.5, { vol: 0.04, freq: 6000 }); },
  peak() { if (!on()) return; [0, 4, 7, 12, 16].forEach((s, i) => bell(hz(s), { vol: 0.11, dur: 1.4, when: i * 0.07 })); pad(hz(-12), { vol: 0.06, dur: 2.2 }); },
  spell() { if (!on()) return; for (let i = 0; i < 7; i++) bell(hz(PENTA[i] + 12), { vol: 0.06, dur: 0.6, when: i * 0.04 }); air(0.6, { vol: 0.05, freq: 7000 }); },
  blitz() { if (!on()) return; air(0.5, { vol: 0.12, freq: 900, attack: 0.005 }); bell(hz(-5), { vol: 0.1, dur: 0.8, bright: 0.5 }); },
  tick() { if (!on()) return; bell(hz(19), { vol: 0.04, dur: 0.15, bright: 0.5 }); },
  win() {
    if (!on()) return;
    [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => bell(hz(s), { vol: 0.12, dur: 1.6, when: i * 0.09 }));
    [0, 4, 7].forEach((s) => pad(hz(s - 12), { vol: 0.06, dur: 3, when: 0.6 }));
  },
  lose() { if (!on()) return; [7, 3, 0, -5].forEach((s, i) => bell(hz(s - 12), { vol: 0.09, dur: 1.2, when: i * 0.22, bright: 0.5 })); },
  deal() { if (!on()) return; for (let i = 0; i < 8; i++) air(0.07, { vol: 0.025, freq: 2600 + i * 150, when: i * 0.07, attack: 0.01 }); },
  fanfare() {
    if (!on()) return;
    const seq = [[0, 0], [4, .18], [7, .36], [12, .54], [7, .8], [12, .98], [16, 1.16], [19, 1.4], [24, 1.7]];
    seq.forEach(([s, w]) => bell(hz(s), { vol: 0.15, dur: 1.8, when: w }));
    [0, 4, 7, 12].forEach((s) => pad(hz(s - 12), { vol: 0.07, dur: 4.5, when: 1.6, attack: 0.3 }));
    for (let i = 0; i < 12; i++) bell(hz(PENTA[i % PENTA.length] + 24), { vol: 0.035, dur: 0.6, when: 2 + i * 0.08 });
  },
  pop() { if (!on()) return; bell(hz(24), { vol: 0.05, dur: 0.2 }); },
};

// ---- ambient music: slow pads and sparse bells
const PROG = {
  day: [[0, 4, 7, 11], [5, 9, 12, 16], [-3, 0, 4, 7], [2, 5, 9, 12]],
  night: [[0, 3, 7, 10], [-4, 0, 3, 7], [-2, 2, 5, 9], [-5, -1, 2, 5]],
};
let step = 0;
function musicTick() {
  if (!ctx || !musicOn) return;
  const prog = PROG[mood] || PROG.day;
  const chord = prog[step % prog.length];
  const base = mood === 'night' ? 130.81 : 174.61;
  chord.forEach((s) => pad(base * Math.pow(2, s / 12), { vol: 0.035, dur: 7.5, attack: 2.2, bus: musicBus }));
  for (let i = 0; i < 3; i++) {
    if (Math.random() < 0.55) {
      const s = chord[Math.floor(Math.random() * chord.length)] + 24;
      bell(base * Math.pow(2, s / 12), { vol: 0.03, dur: 2.2, when: 1 + i * 2 + Math.random(), bus: musicBus, bright: 0.6 });
    }
  }
  step++;
}
function startMusic() {
  if (!ctx || musicTimer) return;
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  musicBus.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 2);
  musicTick();
  musicTimer = setInterval(musicTick, 6500);
}
function stopMusic() {
  if (!ctx) return;
  clearInterval(musicTimer); musicTimer = null;
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  musicBus.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
}
