import { freqOf } from '../model/pitch';
import type { Layer, Payload, Timbre } from '../playback/session';
import type { VoiceBank, VoiceId } from './bank';

/** Một tiếng đã hẹn giờ. Có thể dời điểm kết thúc khi đổi tốc độ giữa nốt ngân. */
export interface Handle { start: number; end: number; setEnd(end: number, now: number): void; stop(now: number): void }
export interface Backing { voice: VoiceId; shift: number }
export interface Mixer { backing?: Backing; ctx: BaseAudioContext; bus: Record<Layer, AudioNode>; bank: VoiceBank | null; voice: VoiceId; /** Dời dòng hát theo quãng tám, tính bằng bán âm */ shift: number }

const FADE = 0.012;

function amp(ctx: BaseAudioContext, dest: AudioNode) { const g = ctx.createGain(); g.gain.value = 0; g.connect(dest); return g; }

/** Đường bao nền phẳng: vào nhanh, giữ, tắt đúng hạn. */
function heldHandle(g: GainNode, srcs: AudioScheduledSourceNode[], start: number, end: number, level: number, attack: number, release: number, onEnd?: (end: number, now: number) => void): Handle {
  const p = g.gain;
  const h: Handle = {
    start, end,
    setEnd(e, now) {
      if (now >= h.end - release) return;
      h.end = e;
      const r = Math.min(release, Math.max(0.004, (e - start) / 3));
      if (now <= start) { p.cancelScheduledValues(0); p.setValueAtTime(0, start); p.linearRampToValueAtTime(level, start + Math.min(attack, (e - start) / 3)); }
      else { p.cancelScheduledValues(now); p.setValueAtTime(level, Math.max(now, start + attack)); }
      const rs = Math.max(e - r, now, start + Math.min(attack, (e - start) / 3));
      p.setValueAtTime(level, rs); p.linearRampToValueAtTime(0, Math.max(e, rs + 0.003));
      srcs.forEach((s) => s.stop(Math.max(e, now) + 0.02));
      onEnd?.(e, now);
    },
    stop(now) {
      h.end = Math.min(h.end, now + FADE);
      if (now < start) { srcs.forEach((s) => s.stop(0)); p.cancelScheduledValues(0); p.setValueAtTime(0, 0); }
      else { p.cancelScheduledValues(now); p.setTargetAtTime(0, now, FADE / 4); srcs.forEach((s) => s.stop(now + FADE * 2)); }
      onEnd?.(now, now);
    },
  };
  h.setEnd(end, -1);
  return h;
}

const waves = new WeakMap<BaseAudioContext, Map<Drawn, PeriodicWave>>();
type Drawn = Exclude<Timbre, keyof typeof STRING>;
function wave(ctx: BaseAudioContext, t: Drawn): PeriodicWave {
  let m = waves.get(ctx);
  if (!m) waves.set(ctx, (m = new Map()));
  let w = m.get(t);
  if (!w) {
    const H = {
      flute: [1, 0.19, 0.08, 0.024], violin: [1, 0.67, 0.42, 0.35, 0.22, 0.21, 0.17, 0.11],
      sax: [1, 0.77, 0.55, 0.21, 0.13], bau: [1, 0.08, 0.03], nhi: [1, 0.48, 0.63, 0.24, 0.38, 0.15],
      pluck: [1, 0.5, 0.28, 0.16, 0.1, 0.06, 0.03], sustain: [1, 0.35, 0.18, 0.06, 0.03], reed: [1, 0.04, 0.55, 0.05, 0.28, 0.04, 0.14, 0.03, 0.07] }[t];
    w = ctx.createPeriodicWave(new Float32Array(H.length + 1), new Float32Array([0, ...H]), { disableNormalization: true });
    m.set(t, w);
  }
  return w;
}
/** Dây gảy tổng hợp (Karplus–Strong): một cú gảy nhiễu chạy vòng trong dây có độ dài bằng một chu kỳ. */
const STRING = {
  guitar: { bright: 0.68, damp: 0.25, ring: 2.6, pick: 0.21, level: 0.31, tail: 0.18 },
  uke: { bright: 0.55, damp: 0.32, ring: 1.1, pick: 0.27, level: 0.32, tail: 0.1 },
  bass: { bright: 0.38, damp: 0.42, ring: 2.4, pick: 0.28, level: 0.34, tail: 0.16 },
  nguyet: { bright: 0.79, damp: 0.21, ring: 1.9, pick: 0.16, level: 0.31, tail: 0.22 },
  // Đàn tranh: dây thép, gảy móng sát ngựa, sáng và ngân dài
  tranh: { bright: 0.85, damp: 0.12, ring: 3.2, pick: 0.12, level: 0.3, tail: 0.35 },
  // Đàn tỳ bà: tiếng đanh, tắt nhanh hơn
  tyba: { bright: 0.6, damp: 0.3, ring: 1.3, pick: 0.22, level: 0.34, tail: 0.12 },
} as const;
const strings = new WeakMap<BaseAudioContext, Map<string, { buf: AudioBuffer; f: number }>>();
function string(ctx: BaseAudioContext, kind: keyof typeof STRING, midi: number) {
  let m = strings.get(ctx); if (!m) strings.set(ctx, (m = new Map()));
  const id = `${kind}${midi}`; let s = m.get(id); if (s) return s;
  const c = STRING[kind], sr = ctx.sampleRate, f = freqOf(midi), N = Math.max(8, Math.round(sr / f - c.damp)), len = Math.ceil(sr * (c.ring + 0.3));
  const buf = ctx.createBuffer(1, len, sr), y = buf.getChannelData(0), line = new Float32Array(N), raw = new Float32Array(N);
  let seed = 9176 + midi, lp = 0, mean = 0;
  for (let i = 0; i < N; i++) { seed = (seed * 16807) % 2147483647; lp += c.bright * ((seed / 2147483647) * 2 - 1 - lp); raw[i] = lp; mean += lp / N; }
  const p = Math.max(1, Math.round(N * c.pick)); // vị trí gảy trên dây làm mất bớt vài họa âm
  for (let i = 0; i < N; i++) line[i] = raw[i]! - mean - (raw[(i + N - p) % N]! - mean) * 0.9;
  const g = 10 ** (-3 / (c.ring * f)); let top = 0;
  for (let i = 0; i < len; i++) { const k = i % N, v = line[k]!; y[i] = v; line[k] = g * ((1 - c.damp) * v + c.damp * line[(k + 1) % N]!); top = Math.max(top, Math.abs(v)); }
  for (let i = 0; i < len; i++) y[i] = y[i]! / top;
  // Bộ lọc trong vòng lặp rút ngắn chu kỳ một phần nhỏ, bù lại khi phát để đúng cao độ
  s = { buf, f: sr / (N - c.damp) }; m.set(id, s); return s;
}
function playString(m: Mixer, dest: AudioNode, midi: number, kind: keyof typeof STRING, start: number, end: number): Handle {
  const { ctx } = m, { buf, f } = string(ctx, kind, midi), g = amp(ctx, dest), n = ctx.createBufferSource(), c = STRING[kind];
  n.buffer = buf; n.playbackRate.value = freqOf(midi) / f; n.connect(g); n.start(Math.max(0, start));
  return heldHandle(g, [n], start, end, c.level, 0.002, Math.min(c.tail, (end - start) * 0.3));
}
export function playTone(m: Mixer, dest: AudioNode, midi: number, timbre: Timbre, legato: boolean, start: number, end: number): Handle {
  if (timbre === 'tranh' || timbre === 'tyba' || timbre === 'guitar' || timbre === 'uke' || timbre === 'bass' || timbre === 'nguyet') return playString(m, dest, midi, timbre, start, end);
  const { ctx } = m, g = amp(ctx, dest), o = ctx.createOscillator();
  o.setPeriodicWave(wave(ctx, timbre)); o.frequency.value = freqOf(midi);
  const gap = legato ? 0 : Math.min(0.03, (end - start) * 0.12);
  const attack = timbre === 'pluck' ? 0.004 : 0.012;
  if (timbre === 'pluck') {
    const dec = ctx.createGain(); dec.gain.setValueAtTime(1.25, Math.max(0, start));
    dec.gain.setTargetAtTime(0.18, start + attack, 1.1 * 2 ** ((60 - midi) / 24));
    o.connect(dec).connect(g);
  } else o.connect(g);
  o.start(Math.max(0, start));
  const h = heldHandle(g, [o], start, end - gap, 0.13, attack, timbre === 'pluck' ? 0.05 : 0.03);
  return h;
}

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise(ctx: BaseAudioContext) {
  let b = noises.get(ctx);
  if (!b) { b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = b.getChannelData(0); let s = 22222; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; } noises.set(ctx, b); }
  return b;
}
function hit(ctx: BaseAudioContext, dest: AudioNode, start: number, level: number, tau: number, src: 'noise' | number, opt: { to?: number; type?: BiquadFilterType; f?: number } = {}): Handle {
  start = Math.max(0, start);
  const g = amp(ctx, dest); let s: AudioScheduledSourceNode;
  if (src === 'noise') { const n = ctx.createBufferSource(); n.buffer = noise(ctx); s = n; } else { const o = ctx.createOscillator(); o.frequency.setValueAtTime(src, start); if (opt.to) o.frequency.exponentialRampToValueAtTime(opt.to, start + tau * 2); s = o; }
  if (opt.f) { const f = ctx.createBiquadFilter(); f.type = opt.type ?? 'bandpass'; f.frequency.value = opt.f; s.connect(f).connect(g); } else s.connect(g);
  g.gain.setValueAtTime(level, start); g.gain.setTargetAtTime(0, start + 0.004, tau);
  const end = start + tau * 7; s.start(start); s.stop(end);
  return { start, end, setEnd() { /* tiếng gõ có độ dài cố định */ }, stop(now) { if (now < start) s.stop(0); else { g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0, now, 0.003); } } };
}
const both = (a: Handle, b: Handle): Handle => ({ start: a.start, end: Math.max(a.end, b.end), setEnd() { /* cố định */ }, stop(n) { a.stop(n); b.stop(n); } });

export function playPerc({ ctx }: Mixer, dest: AudioNode, sound: string, t: number): Handle {
  switch (sound) {
    case 'kick': return hit(ctx, dest, t, 0.55, 0.09, 130, { to: 45 });
    case 'snare': return both(hit(ctx, dest, t, 0.3, 0.05, 'noise', { type: 'highpass', f: 1500 }), hit(ctx, dest, t, 0.2, 0.04, 190));
    case 'hat': return hit(ctx, dest, t, 0.16, 0.018, 'noise', { type: 'highpass', f: 7500 });
    case 'openhat': return hit(ctx, dest, t, 0.16, 0.1, 'noise', { type: 'highpass', f: 7000 });
    case 'tom': return hit(ctx, dest, t, 0.4, 0.09, 180, { to: 95 });
    case 'cymbal': return hit(ctx, dest, t, 0.17, 0.2, 'noise', { type: 'highpass', f: 5000 });
    default: return hit(ctx, dest, t, 0.3, 0.03, 800);
  }
}
const CLICK = [[1050, 0.13], [1500, 0.3], [2100, 0.42]] as const;
export const playClick = ({ ctx }: Mixer, dest: AudioNode, accent: 0 | 1 | 2, t: number) => hit(ctx, dest, t, CLICK[accent][1], 0.014, CLICK[accent][0]);

export function playCount(m: Mixer, dest: AudioNode, n: number, start: number, end: number): Handle | null {
  const buf = m.bank?.count.get(n);
  if (!buf) return null;
  const s = m.ctx.createBufferSource(); s.buffer = buf;
  const g = amp(m.ctx, dest); s.connect(g); s.start(Math.max(0, start));
  return heldHandle(g, [s], start, Math.min(end, start + buf.duration), 0.95, 0.002, 0.02);
}

/** Phần trường độ tối đa dành cho phụ âm đầu. */
const CONS = 0.45;
/** Ngắt hơi rất ngắn trước nốt sau để hai tiếng không dính nhau. */
const breath = (d: number) => Math.min(0.03, d * 0.1);
/** Hát một nốt: phụ âm một lần, nguyên âm lặp tới hạn, âm cuối (Sol) canh khít cuối nốt. */
export function playSung(m: Mixer, dest: AudioNode, sung: Payload & { kind: 'sing' }, start: number, end: number): Handle {
  const syl = { ...sung, midi: sung.midi + m.shift };
  const v = m.bank?.voices.get(m.voice);
  // Ngoài vùng giọng đã kiểm chứng: dùng âm dẫn đúng tần số, không đổi quãng tám.
  if (!v || syl.midi < v.low || syl.midi > v.high) return playTone(m, dest, syl.midi, 'sustain', false, start, end);
  const s = v.syl[syl.syl].reduce((a, b) => (Math.abs(b.midi - syl.midi) < Math.abs(a.midi - syl.midi) ? b : a));
  const { ctx } = m, rate = 2 ** ((syl.midi - s.midi) / 12), f = freqOf(syl.midi);
  const n = ctx.createBufferSource();
  n.buffer = s.main; n.playbackRate.value = rate; n.loop = true; n.loopStart = s.loopStart; n.loopEnd = s.loopEnd;
  const g = amp(ctx, dest); n.connect(g);
  // Nén riêng đầu âm tiết ở nốt ngắn. Luôn phát từ đầu để không mất phụ âm bật.
  const lead = Math.min(s.vowel / rate, (end - start) * CONS);
  if (lead > 0 && lead < s.vowel / rate) {
    n.playbackRate.setValueAtTime(s.vowel / lead, start);
    n.playbackRate.setValueAtTime(rate, start + lead);
  }
  n.start(Math.max(0, start));
  let coda: { src: AudioBufferSourceNode; g: GainNode; at: number } | null = null;
  const tail = amp(ctx, dest); // nhánh riêng cho âm cuối
  tail.gain.value = 1;
  const place = (e: number, now: number) => {
    if (coda) { if (now >= coda.at) return; coda.src.stop(0); coda.g.disconnect(); coda = null; }
    if (!s.coda || e <= now) return;
    const len = s.coda.duration / rate, vowelT = start + lead;
    let at = Math.max(e - len, vowelT + (e - vowelT) * 0.45, now + 0.005);
    const lock = start + lead + (s.loopStart - s.vowel) / rate; // âm cuối được cắt cùng pha với điểm loopStart
    at = lock + Math.ceil((at - lock) * f) / f;
    if (at > e - 0.03) return;
    const src = ctx.createBufferSource(); src.buffer = s.coda; src.playbackRate.value = rate;
    const cg = amp(ctx, tail); src.connect(cg); src.start(at); src.stop(e + 0.02);
    const x = Math.min(0.02, (e - at) / 3);
    cg.gain.setValueAtTime(0, at); cg.gain.linearRampToValueAtTime(1, at + x);
    cg.gain.setValueAtTime(1, Math.max(at + x, e - 0.02)); cg.gain.linearRampToValueAtTime(0, e);
    coda = { src, g: cg, at };
  };
  const release = 0.028;
  // Với âm cuối, phần ngân tắt sớm hơn, âm cuối lấp tới hết nốt.
  const rel = (full: number, now: number) => { const e = full - breath(full - start); place(e, now); return coda ? (coda as { at: number }).at + 0.02 : e; };
  let real = end;
  const inner = heldHandle(g, [n], start, rel(end, -1), 1, 0.003, release);
  const h: Handle = {
    start, end,
    setEnd(e, now) { if (now >= real - 0.03 || (coda && now >= coda.at)) return; real = h.end = e; inner.setEnd(rel(e, now), now); },
    stop(now) { real = h.end = Math.min(real, now + FADE); inner.stop(now); tail.gain.cancelScheduledValues(now); tail.gain.setTargetAtTime(0, Math.max(0, now), FADE / 4); if (coda && now < coda.at) coda.src.stop(0); },
  };
  return h;
}

export function schedule(m: Mixer, layer: Layer, p: Payload, start: number, end: number): Handle | null {
  const dest = m.bus[layer];
  switch (p.kind) {
    case 'click': return playClick(m, dest, p.accent, start);
    case 'count': return playCount(m, dest, p.n, start, end);
    case 'sing': {
      const singer = p.backing && m.backing ? { ...m, ...m.backing } : m;
      const source = singer.bank?.voices.get(singer.voice);
      const pitch = p.midi + singer.shift;
      if (p.vocalOnly && (!source || pitch < source.low || pitch > source.high)) return null;
      if (!p.duet) return playSung(singer, dest, p, start, end);
      const mix = m.ctx.createGain();
      mix.gain.value = p.backing ? Math.min(1, Math.max(0, p.balance ?? 0.42)) : 0.62;
      mix.connect(dest);
      return playSung(singer, mix, p, start, end);
    }
    case 'tone': return playTone(m, dest, p.midi, p.timbre, p.legato, start, end);
    case 'perc': return playPerc(m, dest, p.sound, start);
  }
}
