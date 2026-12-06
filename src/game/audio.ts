// Paprasti sintezuoti garsai (WebAudio) – jokių išorinių failų.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

export function initAudio() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

export function setMuted(m: boolean) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.55;
}
export function isMuted() {
  return muted;
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, delay = 0, slideTo?: number) {
  if (!ctx || !master || muted) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

let noiseBuf: AudioBuffer | null = null;
function noise(dur: number, vol = 0.2, freq = 2000, type: BiquadFilterType = 'lowpass', delay = 0) {
  if (!ctx || !master || muted) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

export const sfx = {
  click() {
    tone(660, 0.06, 'square', 0.06);
  },
  tick() {
    noise(0.05, 0.12, 3200, 'bandpass');
    tone(140, 0.05, 'square', 0.05);
  },
  ring() {
    for (let i = 0; i < 4; i++) {
      tone(1320, 0.07, 'square', 0.07, i * 0.12);
      tone(1100, 0.07, 'square', 0.07, i * 0.12 + 0.06);
    }
  },
  doorbell() {
    tone(880, 0.35, 'sine', 0.16);
    tone(660, 0.5, 'sine', 0.16, 0.25);
  },
  alarm() {
    tone(520, 0.14, 'sawtooth', 0.12);
    tone(390, 0.18, 'sawtooth', 0.12, 0.16);
  },
  warn() {
    tone(700, 0.1, 'triangle', 0.1);
  },
  good() {
    tone(660, 0.1, 'triangle', 0.14);
    tone(880, 0.14, 'triangle', 0.14, 0.09);
    tone(1175, 0.2, 'triangle', 0.14, 0.18);
  },
  bad() {
    tone(260, 0.22, 'sawtooth', 0.13, 0, 150);
  },
  crash() {
    noise(0.7, 0.5, 5000, 'highpass');
    noise(0.3, 0.4, 900, 'lowpass');
    tone(900, 0.12, 'square', 0.06, 0.02, 200);
    tone(1500, 0.08, 'square', 0.05, 0.1, 400);
  },
  pour() {
    noise(0.25, 0.1, 900, 'bandpass');
  },
  coffee() {
    noise(1.4, 0.08, 700, 'bandpass');
    tone(180, 1.2, 'sawtooth', 0.025);
  },
  door() {
    noise(0.15, 0.2, 400, 'lowpass');
    tone(90, 0.15, 'sine', 0.2);
  },
  paper() {
    noise(0.18, 0.12, 4000, 'highpass');
  },
  levelUp() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'square', 0.09, i * 0.1));
  },
  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, 'sawtooth', 0.12, i * 0.25));
  },
  honk() {
    tone(300, 0.25, 'square', 0.1);
  },
};
