import { sweeps } from './tranh';
import { num, sub } from '../model/fraction';
import { inKey, numberName, SYLLABLE, vnName, type Syllable } from '../model/pitch';
import type { Score } from '../model/types';
import { beatInfo, buildPerformance, tempoAt, type Beat, type PerfNote, type Performance } from './performance';

export type Mode = 'steady' | 'echo';
export type CountMode = 'leadin' | 'rests' | 'always' | 'return';
export type Timbre = 'flute' | 'violin' | 'sax' | 'guitar' | 'uke' | 'bass' | 'bau' | 'nhi' | 'nguyet' | 'pluck' | 'sustain' | 'reed' | 'tranh' | 'tyba';
export type Layer = 'click' | 'count' | 'sing' | 'model' | 'accomp';
export type Vocals = 'main' | 'backing' | 'both';
export interface PracticeConfig {
  /** V1 chỉ tạo sự kiện giọng và nhịp, kể cả với cấu hình cũ. */
  readingOnly?: boolean;
  backingVolume?: number;
  vocals?: Vocals;
  backingLine?: string;
  from: number; to: number;
  mode: Mode;
  loop: boolean;
  countBars: 0 | 1 | 2;
  recount: boolean;
  /** Chỉ nghe mẫu ở vòng đầu */
  demoOnce: boolean;
  part: number;
  /** 0 = mọi khuông */
  staff: number;
  /** '' = mọi bè trong khuông */
  voice: string;
  /** Khuông để hát khi tập nhiều khuông, 0 = theo phần tập */
  singStaff: number;
  chordPick: 'high' | 'low';
  /** number: gọi theo số 1–7, tức là theo bậc trong giọng của bài */
  nameBy: 'written' | 'sounding' | 'number';
  countMode: CountMode;
  subdivide: boolean;
  modelInPlay: boolean;
  singInPlay: boolean;
  followInstrument?: boolean;
  rhythmOnly?: boolean;
  melodyOnly?: boolean;
  tuning?: number[];
  timbre: Timbre;
}
export type Payload =
  | { kind: 'click'; accent: 0 | 1 | 2 }
  | { kind: 'count'; n: number }
  | { kind: 'sing'; vocalOnly?: boolean; balance?: number; backing?: boolean; duet?: boolean; syl: Syllable; midi: number }
  | { kind: 'tone'; midi: number; timbre: Timbre; legato: boolean }
  | { kind: 'perc'; sound: string };
/** Thời gian tính bằng giây ở tốc độ gốc của bản nhạc, từ đầu lượt. */
export interface Ev { id: string; t: number; d: number; layer: Layer; p: Payload }
export type SegKind = 'count' | 'demo' | 'play';
export interface Segment { kind: SegKind; dur: number; events: Ev[]; beats: Beat[]; next: SegKind | null }

export const inPractice = (c: PracticeConfig, n: { part: number; staff: number; voice: string }) =>
  n.part === c.part && (c.staff === 0 || n.staff === c.staff) && (c.voice === '' || n.voice === c.voice);

/** Dòng để hát: tại mỗi thời điểm chọn đúng một nốt theo quy tắc cao nhất/thấp nhất. */
export function singLine(perf: Performance, c: PracticeConfig): PerfNote[] {
  const pool = perf.notes.filter((n) => n.midi !== null && inPractice(c, n) && (c.singStaff === 0 || c.staff !== 0 || n.staff === c.singStaff));
  const out: PerfNote[] = [];
  for (const n of pool) {
    const last = out.at(-1);
    if (last && last.t === n.t) { if (c.chordPick === 'high' ? n.midi! > last.midi! : n.midi! < last.midi!) out[out.length - 1] = n; }
    else out.push(n);
  }
  return out.map((n, i) => { const nx = out[i + 1]; return nx && nx.t < n.t + n.d ? { ...n, d: nx.t - n.t } : n; });
}
export const nameOf = (n: PerfNote, c: PracticeConfig) => (c.nameBy === 'sounding' ? n.sounding : c.nameBy === 'number' && n.written ? inKey(n.written, n.src[0]!.note.fifths) : n.written);
/** Chữ hiện trên màn hình cho một nốt có cao độ */
export const noteName = (n: PerfNote, c: PracticeConfig) => (c.nameBy === 'number' ? numberName : vnName)(nameOf(n, c)!);

/** Các khoảng lặng của phần tập, dùng cho báo vào lại và đếm khi nghỉ. */
export function restSpans(perf: Performance, c: PracticeConfig, line?: PerfNote[]): { t: number; end: number; next: PerfNote | null }[] {
  const mine = line ?? perf.notes.filter((n) => inPractice(c, n));
  const out = []; let cover = 0;
  for (const n of mine) { if (n.t > cover + 1e-6) out.push({ t: cover, end: n.t, next: n }); cover = Math.max(cover, n.t + n.d); }
  if (cover < perf.dur - 1e-6) out.push({ t: cover, end: perf.dur, next: null });
  return out;
}

const lineKey = (n: Pick<PerfNote, 'part' | 'staff' | 'voice'>) => JSON.stringify([n.part, n.staff, n.voice]);
/** Chỉ lấy những bè ghi rõ trong đoạn. Không suy bè thứ hai từ các nốt cùng hợp âm. */
function vocalLines(score: Score, perf: Performance, cfg: PracticeConfig) {
  const tracks = new Map<string, Score['notes'][number]>();
  const present = new Set(perf.notes.filter((n) => n.midi !== null).map(lineKey));
  for (const n of score.notes) if (n.midi !== null && !tracks.has(lineKey(n))) tracks.set(lineKey(n), n);
  // Bè có thể vào trễ hoặc được ghi sau lệnh backup. Cố định dòng hát theo khuông và số bè.
  const ordered = [...tracks.values()].sort((a, b) => a.part - b.part || a.staff - b.staff || a.voice.localeCompare(b.voice, 'en', { numeric: true }));
  const lead = ordered.find((n) => inPractice(cfg, n) && (!cfg.singStaff || cfg.staff || n.staff === cfg.singStaff));
  const describe = (n: Score['notes'][number]) => {
    const p = score.parts[n.part]!;
    return { key: lineKey(n), n, label: [p.name, p.staves > 1 ? 'Khuông ' + n.staff : '', (p.voices[n.staff - 1]?.length ?? 0) > 1 ? 'Bè ' + n.voice : ''].filter(Boolean).join(' · ') };
  };
  // Ổn định vai trò cả khi một bè nghỉ suốt đoạn A–B.
  const lines = ordered.map(describe);
  const choices = lines.filter(({n,key}) => lead && n !== lead && (cfg.readingOnly || present.has(key)));
  const other = choices.find((x) => x.key === cfg.backingLine) ?? choices[0];
  const mode = other ? cfg.vocals ?? 'main' : 'main';
  const from = (n: Score['notes'][number]) => singLine(perf, { ...cfg, part: n.part, staff: n.staff, voice: n.voice });
  const main = lead ? from(lead) : [];
  return { lines, lead: lead ? lineKey(lead) : '', choices, mode, main, backing: other ? from(other.n) : [], selected: other?.key ?? '' };
}

export class Session {
  readonly sweeps;
  readonly vocals: ReturnType<typeof vocalLines>;
  readonly perf: Performance;
  readonly rests;
  readonly sing: PerfNote[];
  readonly practice: PerfNote[];
  readonly count: Segment | null;
  private readonly demo: Segment;
  private readonly play: Segment;
  constructor(readonly score: Score, readonly cfg: PracticeConfig) {
    this.perf = buildPerformance(score, cfg.from, cfg.to);
    this.vocals = vocalLines(score, this.perf, cfg);
    this.sing = this.vocals.main;
    const reading = cfg.readingOnly && !cfg.rhythmOnly && !score.parts[cfg.part]!.percussion;
    this.practice = reading ? (this.vocals.mode === 'backing' ? this.vocals.backing : this.sing) : !cfg.readingOnly && cfg.melodyOnly ? this.sing : this.perf.notes.filter((n) => inPractice(cfg, n));
    const selected = !cfg.readingOnly && cfg.melodyOnly ? { ...this.perf, notes: this.practice } : this.perf;
    this.sweeps = !cfg.readingOnly && cfg.timbre === 'tranh' ? sweeps(selected, cfg.tuning, (n) => inPractice(cfg,n) || !!cfg.followInstrument) : [];
    this.rests = restSpans(selected, cfg, reading ? this.practice : undefined);
    if (reading && this.practice.length === 0) this.perf.notices.push('Dòng đang chọn nghỉ suốt đoạn này. Chọn dòng khác trong Âm thanh hoặc đổi đoạn tập.');
    if (reading && this.vocals.mode === 'both' && !this.vocals.backing.length) this.perf.notices.push('Bè phụ nghỉ suốt đoạn này.');
    this.count = cfg.countBars ? this.countSegment(cfg.countBars, cfg.from) : null;
    this.demo = this.music('demo');
    this.play = this.music('play');
  }
  /** Các lượt trong một vòng */
  private cycle(i: number): SegKind[] {
    const c = this.cfg, demo = c.mode === 'echo' && (i === 0 || !c.demoOnce);
    const lead = this.count && (i === 0 || c.recount);
    return [...(demo ? [...(lead ? ['count' as const] : []), 'demo' as const] : []), ...(this.count && (demo ? c.recount : lead) ? ['count' as const] : []), 'play'];
  }
  /** Lượt thứ i kể từ lúc bấm phát; null là hết. */
  at(i: number): Segment | null {
    let k = i, cyc = 0;
    for (;;) {
      const c = this.cycle(cyc);
      if (k < c.length) {
        const kind = c[k]!;
        const after = c.slice(k + 1).concat(this.cfg.loop ? this.cycle(cyc + 1) : []).find((x) => x !== 'count') ?? null;
        const base = kind === 'count' ? this.count! : kind === 'demo' ? this.demo : this.play;
        return { ...base, next: after };
      }
      if (!this.cfg.loop) return null;
      k -= c.length; cyc++;
      if (cyc > 1) { const L = this.cycle(cyc).length; const skip = Math.floor(k / L); k -= skip * L; cyc += skip; }
    }
  }
  countSegment(bars: number, measure: number): Segment {
    const m = this.score.measures[measure]!, b = beatInfo(m.time), q = tempoAt(this.score, measure);
    const len = (num(b.len) * 60) / q;
    const extra = m.pickup ? Math.max(0, num(sub(m.nominal, m.length)) / num(b.len)) : 0;
    const total = bars * b.count + extra;
    const events: Ev[] = [], beats: Beat[] = [];
    for (let i = 0; i < total - 1e-9; i++) {
      const n = (i % b.count) + 1, t = i * len;
      const d = Math.min(len, total * len - t);
      const subs = Array.from({ length: b.subs - 1 }, (_, j) => t + (len * (j + 1)) / b.subs).filter((s) => s < t + d - 1e-9);
      beats.push({ t, d, n, of: b.count, subs, m: -1 });
      events.push({ id: `c${i}`, t, d, layer: 'click', p: { kind: 'click', accent: n === 1 ? 2 : 1 } });
      if (n <= 12) events.push({ id: `v${i}`, t, d, layer: 'count', p: { kind: 'count', n } });
      if (this.cfg.subdivide) subs.forEach((s, j) => events.push({ id: `c${i}.${j}`, t: s, d: Math.min(len / b.subs, t + d - s), layer: 'click', p: { kind: 'click', accent: 0 } }));
    }
    events.sort((x, y) => x.t - y.t);
    return { kind: 'count', dur: total * len, events, beats, next: null };
  }
  private music(kind: 'demo' | 'play'): Segment {
    const c = this.cfg, p = this.perf, ev: Ev[] = [];
    const student = kind === 'play' && c.mode === 'echo';
    p.beats.forEach((b, i) => {
      if (!b.partial) ev.push({ id: `b${i}`, t: b.t, d: b.d, layer: 'click', p: { kind: 'click', accent: b.n === 1 ? 2 : 1 } });
      if (c.subdivide) b.subs.forEach((s, j) => ev.push({ id: `b${i}.${j}`, t: s, d: b.d / 3, layer: 'click', p: { kind: 'click', accent: 0 } }));
      const resting = this.rests.find((r) => b.t >= r.t - 1e-6 && b.t < r.end - 1e-6);
      const returnCue = c.countMode === 'return' && resting?.next && (p.beats[i + b.of]?.t ?? p.dur) >= resting.end - 1e-6;
      if (!b.partial && b.n <= 12 && (c.countMode === 'always' || returnCue || (c.countMode === 'rests' && resting))) ev.push({ id: `n${i}`, t: b.t, d: resting && c.countMode !== 'always' ? Math.min(b.d, resting.end - b.t) : b.d, layer: 'count', p: { kind: 'count', n: b.n } });
    });
    let lastHit = -1;
    if (c.readingOnly && (c.rhythmOnly || this.score.parts[c.part]!.percussion) && (!student || c.singInPlay)) {
      // Một tiếng khô cho mỗi thời điểm cần gõ. Tiếng phách vẫn ở lớp riêng.
      for (const n of this.practice) if (n.t !== lastHit) {
        ev.push({ id: 'r' + n.uid, t: n.t, d: n.d, layer: 'sing', p: { kind: 'click', accent: 0 } });
        lastHit = n.t;
      }
    }
    if (!c.readingOnly) for (const n of c.melodyOnly ? this.practice : p.notes) {
      const mine = inPractice(c, n);
      if (mine && student && !c.modelInPlay) continue;
      if (mine && c.rhythmOnly && n.midi !== null) {
        if (n.t !== lastHit) ev.push({ id: 'hit-' + n.uid, t: n.t, d: n.d, layer: 'model', p: { kind: 'perc', sound: 'snare' } });
        lastHit = n.t; continue;
      }
      ev.push({ id: `${mine ? 'm' : 'a'}${n.uid}`, t: n.t, d: n.d, layer: mine ? 'model' : 'accomp', p: n.midi !== null ? { kind: 'tone', midi: n.midi, timbre: mine || c.followInstrument ? c.timbre : 'pluck', legato: n.legato } : { kind: 'perc', sound: n.perc!.sound } });
    }
    // Các dây giữa chỉ thêm tiếng gảy, không đổi thời gian nốt đích hoặc lời hát.
    for (const {start, end, between} of this.sweeps) {
      const mine = inPractice(c, start);
      if (mine && student && !c.modelInPlay) continue;
      const d = (end.t - start.t) / (between.length + 1);
      between.forEach((midi, i) => ev.push({ id: 'gliss-' + start.uid + '-' + i,
        t: start.t + (i+1)*d, d, layer: mine ? 'model' : 'accomp',
        p: {kind: 'tone', midi, timbre: 'tranh', legato: true} }));
    }
    const { mode, main, backing } = this.vocals;
    const addLine = (notes: PerfNote[], harmony: boolean) => {
      for (const n of notes) {
        const nm = nameOf(n, c);
        if (nm) ev.push({ id: (harmony ? 'h' : 's') + n.uid, t: n.t, d: n.d, layer: 'sing',
          p: { kind: 'sing', ...(c.readingOnly ? { vocalOnly: true, balance: c.backingVolume } : {}), syl: SYLLABLE[nm.step], midi: n.midi!, ...(harmony ? { backing: true } : {}), ...(mode === 'both' && (!student || c.singInPlay) ? { duet: true } : {}) } });
      }
    };
    if (!c.rhythmOnly && mode !== 'backing' && (!student || c.singInPlay)) addLine(main, false);
    // Ở lượt tự chơi, bè phụ vẫn đệm để người tập tự đảm nhiệm giai điệu chính.
    if (!c.rhythmOnly && mode !== 'main') addLine(backing, true);
    ev.sort((a, b) => a.t - b.t);
    return { kind, dur: p.dur, events: ev, beats: p.beats, next: null };
  }
}
