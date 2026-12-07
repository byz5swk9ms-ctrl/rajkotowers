// Synthesised sound effects and ambient music (Web Audio, no audio files needed).
let ctx = null, master = null, sfxGain = null, musicGain = null;
let musicOn = false, soundOn = true, musicTimer = null, theme = 'night';

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.55; sfxGain.connect(master);
    musicGain = ctx.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  if (musicOn && !musicTimer) startMusic();
}

export function setSound(on) { soundOn = on; }
export function setMusic(on) { musicOn = on; if (!ctx) return; on ? startMusic() : stopMusic(); }
export function setTheme(t) { theme = t; }
export function suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); }
export function resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); }

function tone(freq, dur, { type = 'sine', vol = 0.3, attack = 0.005, when = 0, dest = sfxGain, glide = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(freq * glide, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest);
  o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur, { vol = 0.2, freq = 2000, q = 1, when = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ctx.createBufferSource(); s.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(sfxGain); s.start(t);
}

// pentatonic ladder so long combos sound musical
const LADDER = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];
const hz = (semi, base = 392) => base * Math.pow(2, semi / 12);

export const sfx = {
  play(streak = 1) {
    if (!soundOn) return;
    const s = LADDER[Math.min(streak - 1, LADDER.length - 1)];
    noise(0.06, { vol: 0.18, freq: 3500, q: 0.8 });
    tone(hz(s), 0.35, { type: 'triangle', vol: 0.22 });
    tone(hz(s + 12), 0.25, { type: 'sine', vol: 0.08, when: 0.01 });
  },
  draw() { if (!soundOn) return; noise(0.14, { vol: 0.25, freq: 1400, q: 0.6 }); tone(220, 0.12, { type: 'sine', vol: 0.06, glide: 1.5 }); },
  flip() { if (!soundOn) return; noise(0.05, { vol: 0.08, freq: 5000, q: 1.2 }); },
  error() { if (!soundOn) return; tone(140, 0.2, { type: 'square', vol: 0.06, glide: 0.7 }); },
  click() { if (!soundOn) return; tone(660, 0.06, { type: 'sine', vol: 0.08 }); },
  peak() {
    if (!soundOn) return;
    [0, 4, 7, 12].forEach((s, i) => tone(hz(s, 523), 0.7, { type: 'triangle', vol: 0.15, when: i * 0.07 }));
  },
  spell() {
    if (!soundOn) return;
    for (let i = 0; i < 8; i++) tone(hz(LADDER[i] + 12, 523), 0.3, { type: 'sine', vol: 0.07, when: i * 0.035 });
    noise(0.4, { vol: 0.08, freq: 6000, q: 0.5 });
  },
  blitz() { if (!soundOn) return; noise(0.35, { vol: 0.35, freq: 900, q: 0.4 }); tone(880, 0.3, { type: 'sawtooth', vol: 0.05, glide: 0.25 }); },
  win() {
    if (!soundOn) return;
    const seq = [0, 4, 7, 12, 16, 19, 24];
    seq.forEach((s, i) => tone(hz(s, 392), 0.9, { type: 'triangle', vol: 0.16, when: i * 0.09 }));
    [0, 4, 7].forEach((s) => tone(hz(s, 196), 1.8, { type: 'sine', vol: 0.12, when: 0.65 }));
  },
  lose() { if (!soundOn) return; [7, 3, 0].forEach((s, i) => tone(hz(s, 262), 0.6, { type: 'triangle', vol: 0.12, when: i * 0.18 })); },
  deal() { if (!soundOn) return; for (let i = 0; i < 6; i++) noise(0.05, { vol: 0.1, freq: 3000 + i * 200, when: i * 0.06 }); },
};

// ---- ambient music: slow pad chords + sparse bell notes ----
const PROG = {
  night: [[0, 3, 7, 10], [-4, 0, 3, 7], [-2, 2, 5, 9], [-5, -1, 2, 5]], // minor, mystical
  ember: [[0, 3, 7], [1, 5, 8], [-2, 3, 7], [0, 3, 8]],                  // phrygian, darker
};
let step = 0;
function musicTick() {
  if (!ctx || !musicOn) return;
  const prog = PROG[theme] || PROG.night;
  const chord = prog[step % prog.length];
  const base = theme === 'ember' ? 110 : 130.81;
  chord.forEach((s) => {
    tone(base * Math.pow(2, s / 12), 7.5, { type: 'sine', vol: 0.05, attack: 2.2, dest: musicGain });
    tone(base * 2 * Math.pow(2, s / 12) * 1.003, 7, { type: 'triangle', vol: 0.012, attack: 2.5, dest: musicGain });
  });
  for (let i = 0; i < 3; i++) {
    if (Math.random() < 0.6) {
      const s = chord[Math.floor(Math.random() * chord.length)] + 24;
      tone(base * Math.pow(2, s / 12), 2.5, { type: 'sine', vol: 0.025, when: 1 + i * 2 + Math.random(), dest: musicGain });
    }
  }
  step++;
}
function startMusic() {
  if (!ctx || musicTimer) return;
  musicGain.gain.cancelScheduledValues(ctx.currentTime);
  musicGain.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 2);
  musicTick();
  musicTimer = setInterval(musicTick, 6500);
}
function stopMusic() {
  if (!ctx) return;
  clearInterval(musicTimer); musicTimer = null;
  musicGain.gain.cancelScheduledValues(ctx.currentTime);
  musicGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
}
