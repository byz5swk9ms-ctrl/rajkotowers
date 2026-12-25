// RajkoTowers – sound design, synthesised with Web Audio (no audio files).
// Warm instruments plus soft paper noises. Two rules keep it gentle on the ears: no note is higher than TOP, and
// everything passes a low-pass filter. A combo climbs with every card, but never above that limit.
// tools/soundtest.cjs measures both.
const TOP = 1000;         // Hz, highest note anywhere
const LOWPASS = 2600;     // Hz, nothing sharp gets past this
const C4 = 261.63;
let ctx = null, sfxBus = null, musicBus = null;
let musicOn = false, soundOn = true, musicTimer = null, mood = 'day';

const lowpass = (freq, Q = 0.5) => { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = Q; return f; };
const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };

// a small wooden room: short, dark reverb
function makeRoom(seconds = 1.5) {
  const len = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let v = 0;
    for (let i = 0; i < len; i++) { v += ((Math.random() * 2 - 1) - v) * 0.22; d[i] = v * Math.pow(1 - i / len, 3.2); }
  }
  return buf;
}

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    const soft = lowpass(LOWPASS), soft2 = lowpass(LOWPASS), master = gain(0.95);
    soft.connect(soft2); soft2.connect(comp); comp.connect(master); master.connect(ctx.destination);
    const room = ctx.createConvolver(); room.buffer = makeRoom();
    const wet = gain(0.3); room.connect(wet); wet.connect(soft);
    sfxBus = gain(0.65); sfxBus.connect(soft); sfxBus.connect(room);
    musicBus = gain(0); musicBus.connect(soft); musicBus.connect(room);
  }
  if (ctx.state !== 'running') ctx.resume(); // iOS also reports 'interrupted'
  if (musicOn && !musicTimer) startMusic();
}
export function setSound(on) { soundOn = on; }
export function setMusic(on) { musicOn = on; if (!ctx) return; on ? startMusic() : stopMusic(); }
export function setTheme(t) { mood = t; }
export function suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); }
export function resume() { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); }

// ---------------------------------------------------------------- instruments
const hz = (semi) => { let f = C4 * Math.pow(2, semi / 12); while (f > TOP) f /= 2; return f; };

function partial(freq, vol, t, attack, dur, out, type = 'sine') {
  const o = ctx.createOscillator(), g = gain(0);
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
}
// kalimba: round fundamental, a quiet octave that dies away quickly and a dull thumb "tock"
function pluck(semi, { vol = 0.2, dur = 0.9, when = 0, bus = sfxBus, attack = 0.007 } = {}) {
  const t = ctx.currentTime + when, f = hz(semi);
  partial(f, vol, t, attack, dur, bus);
  partial(f * 2, vol * 0.2, t, attack, dur * 0.4, bus);
  partial(f * 3, vol * 0.05, t, attack, dur * 0.18, bus);
}
// breathing chord underneath
function pad(semi, { vol = 0.05, dur = 3, when = 0, bus = sfxBus, attack = 0.5 } = {}) {
  const t = ctx.currentTime + when, f = hz(semi);
  partial(f * 0.998, vol, t, attack, dur, bus);
  partial(f * 1.002, vol, t, attack, dur, bus);
  partial(f * 2, vol * 0.12, t, attack, dur * 0.8, bus);
}
// paper on felt: short dull noise
function paper(dur = 0.1, { vol = 0.15, freq = 700, when = 0, attack = 0.006 } = {}) {
  const t = ctx.currentTime + when, len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(0);
  s.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = 0.8; // lowpass, so that no hiss is left
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t);
}

// ---------------------------------------------------------------- the sound of a combo
// Every card of a combo sounds different and the combo clearly climbs, but no note is higher than TOP.
// Three styles, COMBO_STYLE picks one.
const COMBO_STYLE = 'lift';
const PENTA = [0, 2, 4, 7, 9], MAJOR = [0, 2, 4, 5, 7, 9, 11];
const degree = (scale, n) => scale[n % scale.length] + 12 * Math.floor(n / scale.length);
const D4 = 293.66, up = (f, semi) => f * Math.pow(2, semi / 12);

// electric piano: a sine that is gently bent by a second one, with a slow shimmer
function keys(f, { vol = 0.2, dur = 1.1, when = 0, glow = 1 } = {}) {
  const t = ctx.currentTime + when, o = ctx.createOscillator(), m = ctx.createOscillator(), mg = gain(0), g = gain(0);
  o.frequency.value = f; m.frequency.value = f * 2;
  mg.gain.setValueAtTime(f * 1.1 * glow, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.35);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(vol * 0.35, t + 0.22); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  m.connect(mg); mg.connect(o.frequency); o.connect(g); g.connect(sfxBus);
  [o, m].forEach((x) => { x.start(t); x.stop(t + dur + 0.05); });
  partial(f * 1.004, vol * 0.3, t, 0.02, dur, sfxBus);
}
// marimba: round wooden bar, short
function wood(f, { vol = 0.3, dur = 0.55, when = 0 } = {}) {
  const t = ctx.currentTime + when;
  partial(f, vol, t, 0.003, dur, sfxBus);
  partial(f * 2, vol * 0.28, t, 0.003, dur * 0.5, sfxBus);
  partial(f * 4, vol * 0.12, t, 0.002, dur * 0.18, sfxBus);
}
// harp string
function string(f, { vol = 0.16, dur = 1.3, when = 0 } = {}) {
  const t = ctx.currentTime + when;
  [1, 0.42, 0.2, 0.09].forEach((a, i) => partial(f * (i + 1), vol * a, t, 0.004, dur / (1 + i * 0.7), sfxBus));
}

const COMBOS = {
  // Endless staircase: each note goes up, every five cards the key rises too. The octave below fades in while the
  // high one fades out, so it keeps climbing without ever getting shrill. Each stage of five adds a voice.
  lift(n) {
    const stage = Math.floor((n - 1) / 5), semi = degree(PENTA, n - 1) + 2 * stage;
    const centre = 330 * Math.pow(2, Math.min(n - 1, 14) / 14 * 0.85); // 330 -> 595 Hz
    const tone = (s, vol, when) => {
      const pc = ((s % 12) + 12) % 12, oct = [-1, 0, 1].map((o) => up(D4, pc + 12 * o)).filter((f) => f > 170 && f <= TOP);
      const w = oct.map((f) => Math.exp(-Math.pow(Math.log2(f / centre) / 0.5, 2)));
      const sum = w.reduce((a, x) => a + x, 0);
      oct.forEach((f, i) => { if (w[i] / sum > 0.04) keys(f, { vol: vol * w[i] / sum, when, glow: (0.7 + Math.min(stage, 4) * 0.1) * Math.min(1, 420 / f) }); });
    };
    if (stage >= 1) tone(semi - 5, 0.12, 0);           // from 6: a quick run-up note
    const at = stage >= 1 ? 0.055 : 0;
    tone(semi, 0.27, at);
    if (stage >= 2) tone(semi + 4, 0.1, at + 0.05);    // from 11: a third on top
    if (stage >= 3) tone(semi + 7, 0.1, at + 0.1);     // from 16: a whole chord rolls up
    if (n % 5 === 0) [0, 4, 7, 12].forEach((s, i) => tone(semi + s, 0.13, at + 0.12 + i * 0.06)); // 5, 10, 15 …: little fanfare
  },
  // Marimba that simply walks up the scale, two octaves in 16 cards. After that it dances around at the top.
  stairs(n) {
    const deg = n <= 16 ? n - 1 : 15 - [2, 1, 3, 0, 4, 2, 5, 3, 1, 4, 2, 0][(n - 17) % 12];
    const f = Math.min(TOP, up(D4 * 0.75, degree(MAJOR, deg)));
    wood(f);
    if (n >= 6) wood(up(D4 * 0.75, degree(MAJOR, deg - 2)), { vol: 0.15, when: 0.07 });
    if (n >= 11) wood(up(D4 * 0.75, degree(MAJOR, deg - 4)), { vol: 0.13, when: 0.14 });
    if (n % 5 === 0) [-12, -8, -5, 0].forEach((s, i) => wood(up(f, s), { vol: 0.16, when: 0.2 + i * 0.055 }));
  },
  // Harp: every card is a chord, the chords wander on and get more strings the longer the combo is.
  harp(n) {
    const chord = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14], [4, 7, 11], [9, 12, 16], [2, 5, 9], [7, 12, 16]][(n - 1) % 8];
    const strings = Math.min(7, 1 + Math.ceil(n / 3)), shift = Math.min(5, Math.floor((n - 1) / 8) * 2);
    for (let i = 0; i < strings; i++) {
      let f = up(D4 * 0.75, chord[i % 3] + 12 * Math.floor(i / 3) + shift); while (f > TOP) f /= 2;
      string(f, { vol: 0.2 / Math.sqrt(strings) + (i === strings - 1 ? 0.06 : 0), when: i * 0.032 });
    }
  },
};

const on = () => soundOn && ctx;
const roll = (notes, o = {}, gap = 0.08) => notes.forEach((s, i) => pluck(s, { ...o, when: (o.when || 0) + i * gap }));

export const sfx = {
  play(streak = 1) { if (on()) COMBOS[COMBO_STYLE](Math.max(1, streak)); },
  draw() { if (!on()) return; paper(0.2, { vol: 0.2, freq: 520, attack: 0.03 }); pluck(-8, { vol: 0.07, dur: 0.4, when: 0.03 }); },
  flip() { if (!on()) return; paper(0.06, { vol: 0.1, freq: 700 }); },
  miss() { if (!on()) return; pluck(-5, { vol: 0.15, dur: 0.26 }); pluck(-7, { vol: 0.15, dur: 0.34, when: 0.09 }); },
  click() { if (!on()) return; paper(0.04, { vol: 0.09, freq: 600 }); pluck(4, { vol: 0.06, dur: 0.2 }); },
  open() { if (!on()) return; roll([-5, 0, 4, 7], { vol: 0.1, dur: 0.9 }, 0.07); },
  peak() { if (!on()) return; roll([-5, 0, 4, 7, 12], { vol: 0.14, dur: 1.4 }, 0.09); [-12, -5, 0].forEach((s) => pad(s, { vol: 0.06, dur: 2.2, attack: 0.2 })); },
  spell() { if (!on()) return; roll([0, 2, 4, 7, 9, 7, 12], { vol: 0.1, dur: 0.8 }, 0.06); pad(-5, { vol: 0.05, dur: 1.4, attack: 0.2 }); },
  blitz() { if (!on()) return; paper(0.35, { vol: 0.35, freq: 260, attack: 0.008 }); pluck(-5, { vol: 0.16, dur: 0.7 }); pluck(-12, { vol: 0.14, dur: 0.9, when: 0.03 }); },
  tick() { if (!on()) return; paper(0.04, { vol: 0.1, freq: 500 }); pluck(7, { vol: 0.09, dur: 0.18 }); },
  win() {
    if (!on()) return;
    roll([0, 4, 7, 12, 9, 12, 14, 12], { vol: 0.15, dur: 1.4 }, 0.12);
    [-12, -5, 0, 4].forEach((s) => pad(s, { vol: 0.06, dur: 3, when: 0.7, attack: 0.35 }));
  },
  lose() { if (!on()) return; roll([4, 2, 0, -5], { vol: 0.13, dur: 1.2 }, 0.22); pad(-12, { vol: 0.05, dur: 2, when: 0.6 }); },
  deal() { if (!on()) return; for (let i = 0; i < 9; i++) paper(0.06, { vol: 0.09, freq: 560 + (i % 3) * 90, when: i * 0.08 }); },
  fanfare() {
    if (!on()) return;
    [[0, 0], [4, .18], [7, .36], [12, .56], [9, .86], [12, 1.04], [14, 1.24], [12, 1.6], [7, 1.82], [9, 2], [12, 2.24]].forEach(([s, when]) => { pluck(s, { vol: 0.17, dur: 1.5, when }); pluck(s - 12, { vol: 0.08, dur: 1.3, when: when + 0.01 }); });
    [-12, -5, 0].forEach((s) => pad(s, { vol: 0.06, dur: 2, when: 0.1, attack: 0.3 }));
    [-12, -5, 0, 4].forEach((s) => pad(s, { vol: 0.07, dur: 4.5, when: 2.1, attack: 0.4 }));
  },
  pop() { if (!on()) return; pluck(7, { vol: 0.1, dur: 0.3 }); },
};

// ---------------------------------------------------------------- background music: slow chords and a few kalimba notes
const PROG = {
  day: [[-12, -5, 0, 4], [-15, -3, 0, 4], [-7, -3, 0, 5], [-5, -1, 2, 7]],
  night: [[-15, -8, -3, 0], [-7, -3, 0, 5], [-10, -3, 2, 5], [-8, -5, -1, 4]],
};
let step = 0;
function musicTick() {
  if (!ctx || !musicOn) return;
  const prog = PROG[mood] || PROG.day, chord = prog[step % prog.length];
  chord.forEach((s) => pad(s, { vol: 0.028, dur: 7.8, attack: 2.4, bus: musicBus }));
  for (let i = 0; i < 4; i++) {
    if (Math.random() < 0.5) pluck(chord[1 + Math.floor(Math.random() * 3)] + (Math.random() < 0.4 ? 12 : 0), { vol: 0.045, dur: 1.8, when: 0.8 + i * 1.5 + Math.random() * 0.3, bus: musicBus, attack: 0.015 });
  }
  step++;
}
function startMusic() {
  if (!ctx || musicTimer) return;
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  musicBus.gain.setValueAtTime(musicBus.gain.value, ctx.currentTime);
  musicBus.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 2);
  musicTick();
  musicTimer = setInterval(musicTick, 6500);
}
function stopMusic() {
  if (!ctx) return;
  clearInterval(musicTimer); musicTimer = null;
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  musicBus.gain.setValueAtTime(musicBus.gain.value, ctx.currentTime);
  musicBus.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
}
