import { describe, expect, it } from 'vitest';
import { parseScore } from '../../src/importer/parseScore';
import { buildPerformance, expandOrder } from '../../src/playback/performance';
import { note, sample, session, wrap } from './helpers';
import { vnName } from '../../src/model/pitch';

const near = (a: number[], b: number[]) => { expect(a.length).toBe(b.length); a.forEach((x, i) => expect(x).toBeCloseTo(b[i]!, 9)); };

describe('bài đáp án mục 7', () => {
  it('4/4 đen = 60: vào ở 0, 1, 1.5, 2; Sol4 ở giây 12', () => {
    const p = buildPerformance(sample('kiem-tra-nhip'));
    near(p.notes.map((n) => n.t), [0, 1, 1.5, 2, 12, 13, 14]);
    expect(p.notes.map((n) => n.midi)).toEqual([60, 62, 64, 65, 67, 69, 67]);
    expect(p.measures[0]!.d).toBe(4);
    expect(p.notes[3]!.t + p.notes[3]!.d).toBe(4);
    near(p.beats.map((b) => b.t), Array.from({ length: 16 }, (_, i) => i));
  });
  it('một ô đếm trước ở 60 thêm đúng 4 giây', () => {
    const s = session('kiem-tra-nhip', { countBars: 1 });
    expect(s.at(0)).toMatchObject({ kind: 'count', dur: 4, next: 'play' });
    expect(s.at(1)!.kind).toBe('play');
    expect(s.at(2)).toBeNull();
  });
  it('khoảng nghỉ 8 giây vẫn có đủ phách và biết nốt vào lại', () => {
    const s = session('kiem-tra-nhip');
    expect(s.rests).toHaveLength(1);
    expect(s.rests[0]).toMatchObject({ t: 4, end: 12 });
    expect(vnName(s.rests[0]!.next!.written!)).toBe('Sol4');
    expect(s.at(0)!.events.filter((e) => e.layer === 'click' && e.t >= 4 && e.t < 12)).toHaveLength(8);
  });
  it('6/8 đen chấm = 60: ô 2 giây, phách 0 và 1, móc đơn cách 1/3', () => {
    const p = buildPerformance(sample('nhip-6-8'), 0, 0);
    expect(p.dur).toBeCloseTo(2, 9);
    near(p.beats.map((b) => b.t), [0, 1]);
    near(p.notes.map((n) => n.t), [0, 1 / 3, 2 / 3, 1, 4 / 3, 5 / 3]);
    near(p.beats.flatMap((b) => b.subs), [1 / 3, 2 / 3, 4 / 3, 5 / 3]);
  });
});
describe('tiết tấu tổng hợp', () => {
  const p = buildPerformance(sample('tiet-tau-tong-hop'));
  const q = 60 / 80;
  it('ô lấy đà rơi vào phách 4', () => expect(p.beats[0]).toMatchObject({ n: 4, of: 4, t: 0 }));
  it('đếm trước bù phách thiếu của ô lấy đà', () => expect(session('tiet-tau-tong-hop', { countBars: 1 }).at(0)!.beats.map((b) => b.n)).toEqual([1, 2, 3, 4, 1, 2, 3]));
  it('nhắc lại đơn ô 2–3, mỗi lần có ID riêng', () => {
    expect(p.measures.map((m) => m.index)).toEqual([0, 1, 2, 1, 2, 3, 4, 5, 6]);
    expect(new Set(p.notes.map((n) => n.uid)).size).toBe(p.notes.length);
  });
  it('chùm ba chia đều, chấm dôi và đảo phách đúng mốc', () => {
    near(p.notes.slice(1, 12).map((n) => (n.t / q) - 1), [0, 1 / 3, 2 / 3, 1, 2.5, 3, 4, 4.5, 5.5, 6.5, 7.5]);
  });
  it('dấu nối qua ô thành một tiếng, dấu luyến vẫn là hai nốt', () => {
    const g = p.notes.filter((n) => n.src.length > 1);
    expect(g.map((n) => n.src.length)).toEqual([2, 2]);
    const m4 = p.notes.filter((n) => n.src.some((s) => s.note.measure === 4));
    expect(m4.map((n) => vnName(n.written!))).toEqual(['Sol4', 'Fa4', 'Mi4']);
    expect(m4[1]!.legato).toBe(true); expect(m4[2]!.legato).toBe(false);
  });
  it('đổi tempo đúng chỗ (80 sang 100)', () => {
    expect(p.tempo.map((t) => t.qpm)).toEqual([80, 100]);
    expect(p.measures.at(-1)!.d).toBeCloseTo(4 * 60 / 100, 9);
  });
  it('bắt đầu giữa chuỗi nối thì phát phần còn ngân, và cắt ở cuối B', () => {
    const a = buildPerformance(sample('tiet-tau-tong-hop'), 4, 4);
    expect(a.notes[0]).toMatchObject({ t: 0, midi: 67 });
    const b = buildPerformance(sample('tiet-tau-tong-hop'), 3, 3);
    expect(b.notes.at(-1)!.t + b.notes.at(-1)!.d).toBeCloseTo(b.dur, 9);
  });
  it('đoạn bắt đầu sau dấu nhắc lại thì chơi một lượt và có thông báo', () => {
    const r = expandOrder(sample('tiet-tau-tong-hop').measures, 2, 3);
    expect(r.order).toEqual([2, 3]); expect(r.notices).toHaveLength(1);
  });
});
describe('nhạc cụ', () => {
  it('clarinet Si giáng: Đô4 viết vang Si♭3, chỉ chuyển một lần', () => {
    const n = sample('clarinet-si-giang').notes[0]!;
    expect(vnName(n.written!)).toBe('Đô4'); expect(n.midi).toBe(58); expect(vnName(n.sounding!)).toBe('Si♭3');
    const ev = session('clarinet-si-giang').at(0)!.events.find((e) => e.layer === 'sing')!;
    expect(ev.p).toEqual({ kind: 'sing', syl: 'do', midi: 58 });
    expect(session('clarinet-si-giang', { nameBy: 'sounding' }).at(0)!.events.find((e) => e.layer === 'sing')!.p).toEqual({ kind: 'sing', syl: 'si', midi: 58 });
  });
  it('chuyển quãng tám', () => {
    const s = parseScore(wrap([note('C', 4, 8)], '<time><beats>4</beats><beat-type>4</beat-type></time><transpose><diatonic>0</diatonic><chromatic>0</chromatic><octave-change>-1</octave-change></transpose>'));
    expect(s.notes[0]!.midi).toBe(48); expect(vnName(s.notes[0]!.sounding!)).toBe('Đô3');
  });
  it('piano: tắt một khuông, khuông kia thành đệm', () => {
    const e = session('piano-hai-khuong', { mode: 'echo', staff: 1 });
    const play = [0, 1].map((i) => e.at(i)!).find((s) => s.kind === 'play')!;
    expect(play.events.some((x) => x.layer === 'model')).toBe(false);
    expect(play.events.filter((x) => x.layer === 'accomp').length).toBe(e.perf.notes.filter((n) => n.staff === 2).length);
  });
  it('guitar: hợp âm phát cùng lúc, hát nốt cao nhất hoặc thấp nhất, ký hiệu hợp âm có thời điểm', () => {
    const s = session('guitar-hop-am');
    expect(s.at(0)!.events.filter((x) => x.layer === 'model' && x.t === 0)).toHaveLength(4);
    expect(s.sing[0]!.midi).toBe(60);
    expect(session('guitar-hop-am', { chordPick: 'low' }).sing[0]!.midi).toBe(48);
    expect(s.score.harmonies.filter((h) => h.measure === 6).map((h) => [h.name, h.at.n / h.at.d])).toEqual([['F', 0], ['G7', 2]]);
  });
  it('trống: có tiếng gõ phân biệt, không có tên nốt hay xướng âm', () => {
    const s = session('trong-co-ban');
    expect(s.score.parts[0]!.percussion).toBe(true);
    expect(s.sing).toHaveLength(0);
    expect(new Set(s.perf.notes.map((n) => n.perc!.sound))).toEqual(new Set(['kick', 'snare', 'hat', 'tom', 'cymbal']));
  });
  it('violin: nốt nối ba phách qua ô thành một tiếng 5 phách', () => {
    const n = session('violin-ngan-dai').perf.notes[0]!;
    expect(n.dur).toEqual({ n: 5, d: 1 });
  });
});
describe('hai chế độ', () => {
  it('nghe mẫu rồi tự chơi: luân phiên, lượt tập tắt mẫu và giọng, giữ đệm và phách', () => {
    const s = session('sao-vao-lai', { from: 8, to: 11, mode: 'echo', countBars: 1, loop: true });
    expect(Array.from({ length: 8 }, (_, i) => s.at(i)!.kind)).toEqual(['count', 'demo', 'count', 'play', 'count', 'demo', 'count', 'play']);
    const demo = new Set(s.at(1)!.events.map((e) => e.layer)), play = new Set(s.at(3)!.events.map((e) => e.layer));
    expect(demo).toEqual(new Set(['click', 'model', 'sing', 'accomp']));
    expect(play).toEqual(new Set(['click', 'accomp']));
    expect(s.at(2)!.next).toBe('play'); expect(s.at(3)!.next).toBe('demo');
  });
  it('nghe mẫu một lượt rồi chỉ lặp lượt tập', () => {
    const s = session('sao-vao-lai', { from: 8, to: 11, mode: 'echo', countBars: 1, loop: true, demoOnce: true });
    expect(Array.from({ length: 8 }, (_, i) => s.at(i)!.kind)).toEqual(['count', 'demo', 'count', 'play', 'count', 'play', 'count', 'play']);
    expect(s.at(400)!.kind).toBe('count'); expect(s.at(401)!.kind).toBe('play');
  });
  it('không đếm lại thì lặp liền', () => {
    const s = session('sao-vao-lai', { countBars: 1, loop: true, recount: false });
    expect([0, 1, 2, 3].map((i) => s.at(i)!.kind)).toEqual(['count', 'play', 'play', 'play']);
  });
  it('đếm chỉ khi lấy đà, hoặc cả lúc nghỉ', () => {
    const count = (m: 'leadin' | 'rests' | 'always') => session('sao-vao-lai', { from: 8, to: 11, countMode: m }).at(0)!.events.filter((e) => e.layer === 'count').length;
    expect([count('leadin'), count('rests'), count('always')]).toEqual([0, 8, 16]);
  });
});

describe('bè xướng âm độc lập', () => {
  it('ba cách nghe lấy đúng dòng nốt và cùng thời điểm, không nhân đôi đàn', () => {
    const events = (vocals: 'main' | 'backing' | 'both') =>
      session('piano-hai-khuong', { vocals, singStaff: 1 }).at(0)!.events;
    const main = events('main'), backing = events('backing'), both = events('both');
    const ids = (e: typeof main) => e.filter((x) => x.layer === 'sing').map((x) => [x.id, x.t, x.d]).sort();
    expect(ids(main).length).toBeGreaterThan(0);
    expect(ids(backing).length).toBeGreaterThan(0);
    expect(ids(both)).toEqual(ids([...main, ...backing]));
    expect(both.filter((e) => e.layer !== 'sing')).toEqual(main.filter((e) => e.layer !== 'sing'));
    expect(backing.filter((e) => e.layer === 'sing').every((e) => e.p.kind === 'sing' && e.p.backing)).toBe(true);
    const s = session('piano-hai-khuong', { vocals: 'both', singStaff: 1 });
    expect(s.vocals.backing.every((n) => n.staff === 2)).toBe(true);
  });
  it('không dựng bè từ một dòng giai điệu', () => {
    const s = session('kiem-tra-nhip', { vocals: 'both' });
    expect(s.vocals.mode).toBe('main');
    expect(s.vocals.backing).toEqual([]);
  });
  it('lượt tự chơi chỉ nghe giọng bè khi tắt giọng chính', () => {
    const s = session('piano-hai-khuong', { mode: 'echo', vocals: 'both', singStaff: 1 });
    const voices = s.at(1)!.events.filter((e) => e.p.kind === 'sing');
    expect(voices.length).toBeGreaterThan(0);
    expect(voices.every((e) => e.p.kind === 'sing' && e.p.backing)).toBe(true);
  });
});
