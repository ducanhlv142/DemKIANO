import { DEFAULT_QPM, LIMITS } from '../config';
import { add, cmp, eq, frac, max, parseFrac, sub, ZERO, num, type Frac } from '../model/fraction';
import { midiOf, transposePitch } from '../model/pitch';
import type { Harmony, Measure, Part, Perc, Pitch, Score, ScoreNote, ScoreWarning, Step, TempoMark, TimeSig } from '../model/types';
import { ImportError, parseXml } from './loadFile';

const kids = (e: Element, name?: string) => [...e.children].filter((c) => !name || c.localName === name);
const kid = (e: Element | undefined, name: string) => (e ? [...e.children].find((c) => c.localName === name) : undefined);
const txt = (e: Element | undefined, name: string) => kid(e, name)?.textContent?.trim();

const UNIT: Record<string, Frac> = { long: frac(16), breve: frac(8), whole: frac(4), half: frac(2), quarter: frac(1), eighth: frac(1, 2), '16th': frac(1, 4), '32nd': frac(1, 8), '64th': frac(1, 16) };

function percSound(gm: number | null, name: string, pos: string): Perc['sound'] {
  if (gm !== null) {
    if (gm === 35 || gm === 36) return 'kick';
    if ([37, 38, 39, 40].includes(gm)) return 'snare';
    if (gm === 42 || gm === 44) return 'hat';
    if (gm === 46) return 'openhat';
    if ([41, 43, 45, 47, 48, 50].includes(gm)) return 'tom';
    if ([49, 51, 52, 53, 55, 57, 59].includes(gm)) return 'cymbal';
    return 'other';
  }
  if (/bass|kick/i.test(name)) return 'kick';
  if (/snare/i.test(name)) return 'snare';
  if (/hat/i.test(name)) return 'hat';
  if (/tom/i.test(name)) return 'tom';
  if (/cymb|crash|ride/i.test(name)) return 'cymbal';
  return ({ F4: 'kick', E4: 'kick', C5: 'snare', G5: 'hat', A4: 'tom', D5: 'tom', E5: 'tom', A5: 'cymbal', F5: 'cymbal' } as Record<string, Perc['sound']>)[pos] ?? 'other';
}
const PERC_VN: Record<Perc['sound'], string> = { kick: 'Trống lớn', snare: 'Trống nhỏ', hat: 'Hi-hat', openhat: 'Hi-hat mở', tom: 'Tom', cymbal: 'Chũm chọe', other: 'Gõ' };

function parseTime(t: Element): TimeSig | null {
  if (kid(t, 'senza-misura')) return null;
  const beats = kids(t, 'beats').map((b) => b.textContent!.trim());
  const types = kids(t, 'beat-type').map((b) => Number(b.textContent));
  if (!beats.length || types.some((x) => ![1, 2, 4, 8, 16, 32].includes(x)) || new Set(types).size !== 1) return null;
  const total = beats.join('+').split('+').reduce((s, x) => s + Number(x), 0);
  if (!Number.isInteger(total) || total < 1 || total > 64) return null;
  return { beats: total, beatType: types[0]!, label: `${beats.join('+')}/${types[0]}`, additive: beats.join('+').includes('+') };
}

/** MusicXML (score-partwise) → mô hình bản nhạc. */
/** Trải số lần kết ra mọi ô nằm dưới vạch volta, bù chỗ thiếu số, thiếu vạch đóng hoặc thiếu dấu nhắc lại. */
function spreadEndings(ms: Measure[], volta: Map<number, number[]>, stops: Set<number>) {
  let prev: { end: number; max: number } | null = null;
  for (const [a, given] of [...volta].sort((x, y) => x[0] - y[0])) {
    const linked: boolean = !!prev && prev.end === a - 1, nums: number[] = given.length ? given : [linked ? prev!.max + 1 : 1];
    let b = a; while (b < ms.length - 1 && !stops.has(b) && !ms[b]!.repeatEnd && !volta.has(b + 1)) b++;
    // Vạch không đóng cũng không gặp dấu nhắc lại: chỉ chắc được ô đầu
    if (!stops.has(b) && !ms[b]!.repeatEnd && !volta.has(b + 1)) b = a;
    for (let i = a; i <= b; i++) ms[i]!.endings = nums;
    if (linked && !ms[a - 1]!.repeatEnd) ms[a - 1]!.repeatEnd = 2;
    prev = { end: b, max: Math.max(...nums) };
  }
}
export function parseScore(xml: string): Score {
  const doc = parseXml(xml, 'bản nhạc');
  const root = doc.documentElement;
  if (root.localName === 'score-timewise') throw new ImportError('Tệp dùng cấu trúc score-timewise, chưa được hỗ trợ.', 'Mở bằng MuseScore và xuất lại MusicXML là được.');
  if (root.localName !== 'score-partwise') throw new ImportError(`Tệp XML này không phải bản nhạc MusicXML (thẻ gốc là <${root.localName}>).`);

  const warnings: ScoreWarning[] = [];
  const warned = new Set<string>();
  const warn = (measure: number | null, text: string, severe = false) => {
    const k = `${measure}|${text}`;
    if (!warned.has(k)) { warned.add(k); warnings.push({ measure, text, severe }); }
  };
  const external = [...doc.getElementsByTagName('*')].filter((e) => (e.localName === 'credit-image' || e.localName === 'image' || e.localName === 'link' || e.localName === 'opus'));
  if (external.length) { external.forEach((e) => (e.localName === 'credit-image' ? e.parentElement ?? e : e).remove()); warn(null, 'Đã bỏ ảnh hoặc liên kết ngoài nằm trong tệp.'); }

  const scoreParts = [...doc.getElementsByTagName('score-part')];
  const partEls = kids(root, 'part');
  if (!partEls.length) throw new ImportError('Bản nhạc không có bè nào.');
  const measures: Measure[] = [];
  const notes: ScoreNote[] = [];
  const tempos: TempoMark[] = [];
  const harmonies: Harmony[] = [];
  const parts: Part[] = [];
  const content: Frac[] = [];
  const implicit: boolean[] = [];
  const volta = new Map<number, number[]>(), voltaEnd = new Set<number>();
  const nMeasures = kids(partEls[0]!, 'measure').length;
  if (!nMeasures) throw new ImportError('Bản nhạc không có ô nhịp nào.');

  partEls.forEach((pe, pi) => {
    const id = pe.getAttribute('id') ?? `P${pi + 1}`;
    const sp = scoreParts.find((s) => s.getAttribute('id') === id);
    const instName = new Map(kids(sp ?? pe, 'score-instrument').map((i) => [i.getAttribute('id'), txt(i, 'instrument-name') ?? '']));
    const instGm = new Map(kids(sp ?? pe, 'midi-instrument').map((i) => [i.getAttribute('id'), txt(i, 'midi-unpitched') ? Number(txt(i, 'midi-unpitched')) - 1 : null]));
    const part: Part = { index: pi, id, name: txt(sp, 'part-name') || `Bè ${pi + 1}`, staves: 1, voices: [], percussion: false, transpose: 0 };
    const voices: Set<string>[] = [];
    let divisions: Frac | null = null;
    let time: TimeSig = { beats: 4, beatType: 4, label: '4/4', additive: false };
    const transpose = new Map<number, { d: number; c: number }>();
    let fifths = 0;
    const slurs = new Map<string, number>();
    const els = kids(pe, 'measure');
    if (els.length !== nMeasures) warn(null, `Bè "${part.name}" có ${els.length} ô, khác bè đầu (${nMeasures} ô).`, true);

    els.slice(0, nMeasures).forEach((me, mi) => {
      let pos = ZERO, end = ZERO, chordOnset = ZERO, el = -1;
      let chordBase: Frac | undefined;
      const q = (s: string | undefined, where: string): Frac => {
        if (!divisions) throw new ImportError(`Ô ${mi + 1}, bè "${part.name}": thiếu <divisions> trước nốt đầu tiên.`);
        let v: Frac;
        try { v = parseFrac(s ?? ''); } catch { throw new ImportError(`Ô ${mi + 1}, bè "${part.name}": trường độ của ${where} không hợp lệ ("${s ?? ''}").`); }
        if (v.n === 0) throw new ImportError(`Ô ${mi + 1}, bè "${part.name}": trường độ bằng 0.`);
        if (v.n < 0) throw new ImportError(`Ô ${mi + 1}, bè "${part.name}": trường độ âm.`);
        return frac(v.n * divisions.d, v.d * divisions.n);
      };
      const m: Measure = pi === 0
        ? (measures[mi] = { index: mi, number: me.getAttribute('number') ?? String(mi + 1), time, nominal: ZERO, length: ZERO, start: ZERO, pickup: false, repeatStart: false, repeatEnd: 0, endings: null })
        : measures[mi]!;
      if (pi === 0) implicit[mi] = me.getAttribute('implicit') === 'yes';

      for (const e of kids(me)) {
        switch (e.localName) {
          case 'attributes': {
            const dv = txt(e, 'divisions');
            if (dv) { divisions = parseFrac(dv); if (divisions.n <= 0) throw new ImportError(`Ô ${mi + 1}: <divisions> phải lớn hơn 0.`); }
            const kf = Number(txt(kid(e, 'key'), 'fifths')); if (kid(e, 'key') && Number.isInteger(kf) && Math.abs(kf) <= 7) fifths = kf;
            const st = Number(txt(e, 'staves') ?? 0);
            if (st > part.staves) part.staves = st;
            const te = kid(e, 'time');
            if (te) {
              const t = parseTime(te);
              if (t) { time = t; if (pos.n > 0) warn(mi, 'Đổi số chỉ nhịp giữa ô, phách có thể lệch.', true); }
              else warn(mi, 'Nhịp tự do hoặc số chỉ nhịp phức tạp chưa hỗ trợ; giữ số chỉ nhịp trước đó.', true);
            }
            for (const tr of kids(e, 'transpose')) {
              const oct = Number(txt(tr, 'octave-change') ?? 0);
              const c = Number(txt(tr, 'chromatic') ?? 0) + oct * 12;
              const d = txt(tr, 'diatonic') !== undefined ? Number(txt(tr, 'diatonic')) + oct * 7 : Math.round((c * 7) / 12);
              transpose.set(Number(tr.getAttribute('number') ?? 0), { d, c });
              part.transpose = c;
            }
            if (kids(e, 'clef').some((c) => txt(c, 'sign') === 'percussion')) part.percussion = true;
            if (kids(e, 'clef').some((c) => txt(c, 'sign') === 'TAB')) warn(mi, 'Có khuông TAB; app chỉ phát cao độ, chưa hướng dẫn thế bấm.');
            if (kids(e, 'measure-style').some((s) => kid(s, 'measure-repeat') || kid(s, 'slash') || kid(s, 'beat-repeat'))) warn(mi, 'Ký hiệu lặp ô hoặc gạch chéo chưa được phát ra tiếng.', true);
            break;
          }
          case 'backup': chordBase = undefined; pos = sub(pos, q(txt(e, 'duration'), '<backup>')); if (pos.n < 0) { warn(mi, 'Lệnh <backup> lùi quá đầu ô.', true); pos = ZERO; } break;
          case 'forward': chordBase = undefined; pos = add(pos, q(txt(e, 'duration'), '<forward>')); end = max(end, pos); break;
          case 'direction':
          case 'sound': {
            const sound = e.localName === 'sound' ? e : kid(e, 'sound');
            let qpm = Number(sound?.getAttribute('tempo') ?? NaN);
            const met = kids(e, 'direction-type').map((d) => kid(d, 'metronome')).find(Boolean);
            if (!(qpm > 0) && met && txt(met, 'per-minute')) {
              const unit = UNIT[txt(met, 'beat-unit') ?? ''];
              const per = parseFloat(/[\d.]+/.exec(txt(met, 'per-minute')!)?.[0] ?? '');
              if (unit && per > 0) { let u = num(unit), x = u; for (let i = kids(met, 'beat-unit-dot').length; i > 0; i--) { x /= 2; u += x; } qpm = per * u; }
            }
            if (qpm > 0 && qpm < 1000) {
              const off = txt(e, 'offset');
              let at = pos;
              if (off && divisions) { const o = parseFrac(off); at = max(ZERO, add(pos, frac(o.n * divisions.d, o.d * divisions.n))); }
              const same = tempos.find((t) => t.measure === mi && eq(t.at, at));
              if (!same) tempos.push({ measure: mi, at, qpm });
            }
            for (const a of ['dacapo', 'dalsegno', 'tocoda', 'fine', 'coda']) if (sound?.hasAttribute(a)) warn(mi, 'Có D.C./D.S./Coda/Fine. App chưa nhảy theo ký hiệu này, nhạc phát thẳng theo thứ tự ô viết.', true);
            if (kids(e, 'direction-type').some((d) => kid(d, 'segno') || kid(d, 'coda'))) warn(mi, 'Có D.C./D.S./Coda/Fine. App chưa nhảy theo ký hiệu này, nhạc phát thẳng theo thứ tự ô viết.', true);
            break;
          }
          case 'harmony': {
            const r = kid(e, 'root'), k = kid(e, 'kind');
            const ALT: Record<string, string> = { '1': '♯', '-1': '♭' };
            const SHORT: Record<string, string> = { major: '', minor: 'm', dominant: '7', 'major-seventh': 'maj7', 'minor-seventh': 'm7', diminished: 'dim', augmented: 'aug', 'suspended-fourth': 'sus4', 'suspended-second': 'sus2' };
            const name = r ? `${txt(r, 'root-step') ?? ''}${ALT[txt(r, 'root-alter') ?? ''] ?? ''}${k?.getAttribute('text') ?? SHORT[k?.textContent?.trim() ?? ''] ?? ` ${k?.textContent?.trim()}`}` : 'N.C.';
            const bass = kid(e, 'bass');
            let at = pos;
            const off = txt(e, 'offset');
            if (off && divisions) { const o = parseFrac(off); at = max(ZERO, add(pos, frac(o.n * divisions.d, o.d * divisions.n))); }
            harmonies.push({ measure: mi, part: pi, at, name: name + (bass ? `/${txt(bass, 'bass-step')}${ALT[txt(bass, 'bass-alter') ?? ''] ?? ''}` : '') });
            break;
          }
          case 'barline': {
            if (pi) break;
            const rep = kid(e, 'repeat');
            if (rep?.getAttribute('direction') === 'forward') m.repeatStart = true;
            if (rep?.getAttribute('direction') === 'backward') m.repeatEnd = Math.min(16, Math.max(2, Number(rep.getAttribute('times') ?? 2) || 2));
            const en = kid(e, 'ending');
            if (en) {
              const type = en.getAttribute('type');
              if (type === 'start') volta.set(mi, (en.getAttribute('number') ?? '').split(/[,\s]+/).map(Number).filter((x) => x > 0));
              else voltaEnd.add(mi);
            }
            break;
          }
          case 'note': {
            el++;
            if (notes.length > LIMITS.notes) throw new ImportError('Bản nhạc có quá nhiều nốt.');
            const staff = Number(txt(e, 'staff') ?? 1);
            if (!Number.isInteger(staff) || staff < 1 || staff > 128) throw new ImportError(`Ô ${mi+1}: số khuông không hợp lệ.`);
            const voice = txt(e, 'voice') ?? '1';
            const chord = !!kid(e, 'chord');
            if (kid(e, 'grace')) { warn(mi, 'Nốt láy (hoa mỹ) hiện trên khuông nhưng chưa phát tiếng.'); break; }
            const dur = q(txt(e, 'duration'), 'nốt');
            if (chord && (!chordBase || cmp(dur,chordBase)>0))
              throw new ImportError(`Ô ${mi+1}, bè "${part.name}": thiếu nốt đầu hợp âm hoặc nốt chồng dài hơn nốt đầu.`);
            if (!chord) chordBase = kid(e,'rest') ? undefined : dur;
            const onset = chord ? chordOnset : pos;
            if (!chord) { chordOnset = pos; pos = add(pos, dur); end = max(end, pos); }
            part.staves = Math.max(part.staves, staff);
            if (kid(e, 'cue')) break;
            const nota = kids(e, 'notations');
            const vk = `${staff}|${voice}`;
            let depth = slurs.get(vk) ?? 0;
            for (const s of nota.flatMap((n) => kids(n, 'slur'))) { if (s.getAttribute('type') === 'start') depth++; else if (s.getAttribute('type') === 'stop') depth = Math.max(0, depth - 1); }
            slurs.set(vk, depth);
            if (kid(e, 'rest') || dur.n === 0) break;
            const orn = nota.flatMap((n) => kids(n, 'ornaments')).flatMap((o) => kids(o)).filter((o) => o.localName !== 'accidental-mark');
            if (orn.length) warn(mi, 'Láy rền, tremolo hoặc hoa mỹ phát như nốt thường.');
            if (nota.some((n) => kid(n, 'fermata'))) warn(mi, 'Dấu miễn nhịp (fermata) không làm chậm tiếng phách.');
            (voices[staff - 1] ??= new Set()).add(voice);
            const pe2 = kid(e, 'pitch'), un = kid(e, 'unpitched');
            let written: Pitch | null = null, sounding: Pitch | null = null, midi: number | null = null, perc: Perc | null = null;
            const inst = kid(e, 'instrument')?.getAttribute('id') ?? null;
            if (pe2) {
              const step = txt(pe2, 'step') as Step;
              const rawOctave = txt(pe2, 'octave'), rawAlter = txt(pe2, 'alter');
              const octave = rawOctave && /^[0-9]$/.test(rawOctave) ? Number(rawOctave) : NaN;
              const alter = rawAlter === '' ? NaN : Number(rawAlter ?? 0);
              if (!step || !'CDEFGAB'.includes(step) || step.length !== 1 || !Number.isInteger(octave) || !Number.isFinite(alter)) throw new ImportError(`Ô ${mi + 1}, bè "${part.name}": cao độ không hợp lệ.`);
              if (!Number.isInteger(alter)) warn(mi, 'Có vi cao độ (1/4 cung); tên nốt được làm tròn khi hiển thị.');
              written = { step, octave, alter };
              const tr = transpose.get(staff) ?? transpose.get(0) ?? { d: 0, c: 0 };
              sounding = transposePitch(written, tr.d, tr.c);
              midi = midiOf(sounding);
            } else if (un) {
              const posn = `${txt(un, 'display-step') ?? 'B'}${txt(un, 'display-octave') ?? 4}`;
              const nm = (inst && instName.get(inst)) || '';
              const sound = percSound(inst ? instGm.get(inst) ?? null : null, nm, posn);
              perc = { sound, name: PERC_VN[sound] };
            } else throw new ImportError(`Ô ${mi+1}, bè "${part.name}": nốt thiếu cao độ và không có dấu lặng.`);
            const gliss = nota.flatMap((x) => kids(x, 'glissando'));
            const mark = (kind: string) => {
              const g = gliss.find((x) => x.getAttribute('type') === kind);
              return g ? g.getAttribute('number') || '1' : undefined;
            };
            const ties = kids(e, 'tie').map((t) => t.getAttribute('type'));
            if (!ties.length) {
              for (const t of nota.flatMap((x) => kids(x,'tied'))) {
                const type = t.getAttribute('type');
                if (type === 'continue') ties.push('stop','start');
                else if (type === 'start' || type === 'stop') ties.push(type);
              }
            }
            notes.push({ glissStart: mark('start'), glissStop: mark('stop'), id: `p${pi}m${mi}n${notes.length}`, part: pi, staff, voice, measure: mi, el, onset, dur, written, sounding, midi, perc, tieStart: ties.includes('start'), tieStop: ties.includes('stop'), legato: depth > 0, fifths });
            break;
          }
        }
      }
      if (pi === 0) { m.time = time; m.nominal = frac(time.beats * 4, time.beatType); }
      else if (m.time.label !== time.label) warn(mi, `Bè "${part.name}" có số chỉ nhịp khác bè đầu (đa nhịp).`, true);
      content[mi] = max(content[mi] ?? ZERO, end);
    });
    const own = notes.filter((n) => n.part === pi);
    if (own.length && own.every((n) => n.perc)) part.percussion = true;
    if (own.some((n) => !n.perc)) part.percussion = false;
    part.voices = Array.from({ length: part.staves }, (_, i) => [...(voices[i] ?? [])].sort());
    parts.push(part);
  });

  spreadEndings(measures, volta, voltaEnd);
  let start = ZERO;
  measures.forEach((m, i) => {
    const c = content[i] ?? ZERO;
    m.length = c.n === 0 ? m.nominal : c;
    const short = cmp(m.length, m.nominal) < 0;
    if (short && i === 0) m.pickup = true;
    else if (cmp(m.length, m.nominal) > 0) warn(i, `Ô dài hơn số chỉ nhịp ${m.time.label}; phát đúng theo dữ liệu.`, true);
    else if (short && !implicit[i] && i !== measures.length - 1 && !m.repeatEnd && !measures[i + 1]?.repeatStart) { warn(i, `Ô thiếu phách so với ${m.time.label}; phần thiếu được coi là lặng.`, true); m.length = m.nominal; }
    m.start = start;
    start = add(start, m.length);
  });
  if (!notes.length) throw new ImportError('Bản nhạc không có nốt nào để tập.');
  const byPos = (a: { measure: number; at: Frac }, b: { measure: number; at: Frac }) => a.measure - b.measure || cmp(a.at, b.at);
  if (!kids(partEls[0]!, 'measure')[0]!.querySelector('attributes > time')) {
    warn(0, 'Thiếu số chỉ nhịp đầu bài. Tạm đếm theo 4/4, hãy đối chiếu bản gốc trước khi tập.', true);
  }
  tempos.sort(byPos); harmonies.sort(byPos);
  const tempoMissing = !tempos.length || tempos[0]!.measure > 0 || tempos[0]!.at.n > 0;
  if (tempoMissing) tempos.unshift({ measure: 0, at: ZERO, qpm: DEFAULT_QPM });
  notes.sort((a, b) => a.measure - b.measure || cmp(a.onset, b.onset) || a.part - b.part || a.staff - b.staff);

  const title = txt(kid(root, 'work'), 'work-title') || txt(root, 'movement-title') || 'Bản nhạc không tên';
  const composer = kids(kid(root, 'identification') ?? root, 'creator').find((c) => c.getAttribute('type') === 'composer')?.textContent?.trim() ?? '';
  const clean = new XMLSerializer().serializeToString(doc);
  let h = 2166136261;
  for (let i = 0; i < clean.length; i++) h = Math.imul(h ^ clean.charCodeAt(i), 16777619);
  return { title, composer, parts, measures, notes, tempos, harmonies, tempoMissing, warnings, xml: clean, key: `${(h >>> 0).toString(36)}-${clean.length}` };
}
