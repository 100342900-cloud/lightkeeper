// Tiny WebAudio synth. Off by default (Reddit is often opened in public); the choice is remembered.
const KEY = 'lightkeeper:sound';
let ctx: AudioContext | null = null;

export const soundOn = (): boolean => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
export const setSound = (on: boolean) => {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* storage unavailable: sound just stays off next time */
  }
};

const tone = (freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'sine') => {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
  g.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + at);
  o.stop(ctx.currentTime + at + dur + 0.05);
};

const ready = (): boolean => {
  if (!soundOn()) return false;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return true;
  } catch {
    return false;
  }
};

// Pentatonic so any order of events sounds friendly.
const PENT = [392, 440, 523.25, 587.33, 659.25, 784, 880];
export const sfx = {
  place: () => ready() && (tone(300, 0, 0.09, 0.07, 'triangle'), tone(450, 0.03, 0.07, 0.04, 'triangle')),
  turn: () => ready() && tone(520, 0, 0.06, 0.05, 'triangle'),
  remove: () => ready() && tone(220, 0, 0.1, 0.05, 'triangle'),
  lantern: (n: number) => ready() && tone(PENT[Math.min(n, PENT.length - 1)]!, 0, 0.5, 0.09),
  win: () => ready() && [523.25, 659.25, 784, 1046.5].forEach((f, k) => tone(f, k * 0.09, 0.7, 0.08)),
};
