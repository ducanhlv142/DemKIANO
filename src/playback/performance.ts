import { add, cmp, eq, frac, min, num, sub, ZERO, type Frac } from '../model/fraction';
import type { Measure, Perc, Pitch, Score, ScoreNote, TimeSig } from '../model/types';

/** Phách lớn: 6/8, 9/8, 12/8 gộp ba móc đơn; còn lại theo mẫu số. */
export function beatInfo(t: TimeSig): { len: Frac; count: number; subs: number; compound: boolean } {
  const compound = !t.additive && t.beatType >= 8 && t.beats > 3 && t.beats % 3 === 0;
  return compound
    ? { len: frac(12, t.beatType), count: t.beats / 3, subs: 3, compound }
    : { len: frac(4, t.beatType), count: t.beats, subs: 2, compound };
}
export interface PerfNote {
  /** ID gốc + lần xuất hiện khi nhắc lại */
  uid: string;
  /** Các nốt viết được nối lại thành một tiếng, kèm lúc bắt đầu để tô sáng đúng nốt */
  src: { note: ScoreNote; t: number }[];
  part: number; staff: number; voice: string;
  midi: number | null; written: Pitch | null; sounding: Pitch | null; perc: Perc | null;
  start: Frac; dur: Frac;
  t: number; d: number;
  legato: boolean;
}
export interface Beat { full?: number; partial?: boolean; t: number; d: number; n: number; of: number; subs: number[]; m: number }
export interface PerfMeasure { index: number; occ: number; start: Frac; length: Frac; t: number; d: number; beats: Beat[]; repeated: boolean }
export interface Performance {
  from: number; to: number;
  measures: PerfMeasure[];
  notes: PerfNote[];
  beats: Beat[];
  dur: number;
  tempo: { pos: number; t: number; qpm: number }[];
  notices: string[];
}

export function tempoAt(score: Score, measure: number, at: Frac = ZERO): number {
  let q = score.tempos[0]!.qpm;
  for (const t of score.tempos) if (t.measure < measure || (t.measure === measure && cmp(t.at, at) <= 0)) q = t.qpm;
  return q;
}

/** Thứ tự ô sau khi mở dấu nhắc lại và ô kết thay đổi (lần 1, lần 2…) trong khoảng [from, to]. */
export function expandOrder(ms: Measure[], from: number, to: number): { order: number[]; notices: string[] } {
  const order: number[] = [], notices: string[] = [];
  /** Đầu đoạn nhắc lại chứa ô i: dấu mở gần nhất, hoặc ngay sau đoạn nhắc lại trước. */
  const head = (i: number) => { let s = i; while (s > 0 && !ms[s]!.repeatStart && !(ms[s - 1]!.repeatEnd && !ms[s]!.endings) && !(ms[s - 1]!.endings && !ms[s]!.endings)) s--; return s; };
  let sec = head(from), pass = 1, i = from;
  const whole = sec === from;
  if (!whole && ms[from]!.endings) pass = ms[from]!.endings![0]!;
  for (let guard = 0; i <= to && guard < 20000; guard++) {
    const m = ms[i]!;
    if (i > from && i !== sec && head(i) === i) { sec = i; pass = 1; }
    if (m.endings && !m.endings.includes(pass)) { if (sec < from) pass = m.endings[0]!; else { i++; continue; } }
    order.push(i);
    if (m.repeatEnd) {
      let total = m.repeatEnd;
      if (m.endings) { let e = i + 1; total = Math.max(...m.endings); while (e < ms.length && ms[e]!.endings && !ms[e]!.repeatStart) total = Math.max(total, ...ms[e++]!.endings!); total = Math.max(total, m.endings.length === 1 && total === 1 ? 2 : total); }
      if (sec < from) notices.push(`Đoạn tập bắt đầu sau dấu nhắc lại của ô ${m.number}, nên đoạn này chỉ chơi một lượt.`);
      // Đoạn tập dừng ngay ở ô kết này thì quay lại sẽ không có ô kết của lần sau để chơi
      else if (pass < total && !(m.endings && i === to && !m.endings.includes(pass + 1))) { pass++; i = sec; continue; }
    }
    i++;
  }
  return { order, notices };
}

function measureBeats(m: Measure, start: Frac): { partial?: boolean; pos: Frac; end: Frac; n: number; of: number; subs: Frac[] }[] {
  const b = beatInfo(m.time);
  const out = [];
  // Ô lấy đà: phách đếm lùi từ vạch cuối ô.
  const lead = m.pickup ? sub(m.nominal, m.length) : ZERO;
  for (let k = 0; ; k++) {
    const p = sub(frac(b.len.n * k, b.len.d), lead);
    if (cmp(p, m.length) >= 0) break;
    const e = min(add(p, b.len), m.length);
    if (cmp(e, ZERO) <= 0) continue;
    const subs: Frac[] = [];
    for (let j = 1; j < b.subs; j++) { const s = add(p, frac(b.len.n * j, b.len.d * b.subs)); if (s.n >= 0 && cmp(s, m.length) < 0) subs.push(add(start, s)); }
    out.push({ ...(p.n < 0 ? { partial: true } : {}), pos: p.n < 0 ? start : add(start, p), end: add(start, e), n: (k % b.count) + 1, of: b.count, subs });
  }
  return out;
}

export function buildPerformance(score: Score, from = 0, to = score.measures.length - 1): Performance {
  const { order, notices } = expandOrder(score.measures, from, to);
  const occ = new Map<number, number>();
  const byMeasure = new Map<number, ScoreNote[]>();
  for (const n of score.notes) { const a = byMeasure.get(n.measure); if (a) a.push(n); else byMeasure.set(n.measure, [n]); }

  // Bản đồ tempo trên trục thời gian đã mở nhắc lại
  const tempo: Performance['tempo'] = [];
  const raw: { m: Measure; occ: number; start: Frac }[] = [];
  let pos = ZERO;
  const mark = (p: Frac, qpm: number) => {
    const last = tempo.at(-1), x = num(p);
    if (last && last.qpm === qpm) return;
    if (last && last.pos === x) { last.qpm = qpm; return; }
    tempo.push({ pos: x, qpm, t: last ? last.t + ((x - last.pos) * 60) / last.qpm : 0 });
  };
  for (const idx of order) {
    const m = score.measures[idx]!;
    const o = (occ.get(idx) ?? 0) + 1; occ.set(idx, o);
    raw.push({ m, occ: o, start: pos });
    mark(pos, tempoAt(score, idx));
    for (const t of score.tempos) if (t.measure === idx && t.at.n > 0 && cmp(t.at, m.length) < 0) mark(add(pos, t.at), t.qpm);
    pos = add(pos, m.length);
  }
  const total = pos;
  const sec = (p: Frac) => {
    const x = num(p);
    let s = tempo[0]!;
    for (const t of tempo) { if (t.pos <= x) s = t; else break; }
    return s.t + ((x - s.pos) * 60) / s.qpm;
  };

  const measures: PerfMeasure[] = raw.map((r, k) => {
    const end = add(r.start, r.m.length), t = sec(r.start);
    const beatLen = num(beatInfo(r.m.time).len);
    const beats = measureBeats(r.m, r.start).map((b) => {
      const d = sec(b.end) - sec(b.pos);
      return { ...(b.partial ? { partial: true } : {}), t: sec(b.pos), d,
        full: d * beatLen / num(sub(b.end,b.pos)), n: b.n, of: b.of, subs: b.subs.map(sec), m: k };
    });
    return { index: r.m.index, occ: r.occ, start: r.start, length: r.m.length, t, d: sec(end) - t, beats, repeated: (occ.get(r.m.index) ?? 1) > 1 };
  });

  const notes: PerfNote[] = [];
  const open = new Map<string, PerfNote>();
  for (const r of raw) for (const n of byMeasure.get(r.m.index) ?? []) {
    if (cmp(n.onset, r.m.length) >= 0) continue;
    const start = add(r.start, n.onset);
    const end = min(add(start, n.dur), total);
    const t = sec(start);
    const k = `${n.part}|${n.staff}|${n.voice}|${n.midi ?? n.perc?.sound}`;
    const prev = n.tieStop ? open.get(k) : undefined;
    if (prev && eq(add(prev.start, prev.dur), start)) {
      prev.dur = sub(end, prev.start); prev.d = sec(end) - prev.t; prev.src.push({ note: n, t }); prev.legato = n.legato;
      if (!n.tieStart) open.delete(k);
      continue;
    }
    const p: PerfNote = { uid: `${n.id}#${r.occ}`, src: [{ note: n, t }], part: n.part, staff: n.staff, voice: n.voice, midi: n.midi, written: n.written, sounding: n.sounding, perc: n.perc, start, dur: sub(end, start), t, d: sec(end) - t, legato: n.legato };
    notes.push(p);
    if (n.tieStart) open.set(k, p);
  }
  return { from, to, measures, notes, beats: measures.flatMap((m) => m.beats), dur: sec(total), tempo, notices };
}
