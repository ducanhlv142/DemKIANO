import { restoreInk } from '../../src/importer/contrast';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { autofix } from '../../src/importer/autofix';
import type { Gray } from '../../src/importer/nhacso/anh';
import { cells, lengths, pageFit, total } from '../../src/importer/nhacso/nhip';
import { readJianpu } from '../../src/importer/nhacso/read';
import { jianpuToXml, keyShift } from '../../src/importer/nhacso/toXml';
import type { JianpuPage, Num } from '../../src/importer/nhacso/types';
import { parseScore } from '../../src/importer/parseScore';
import { num } from '../../src/model/fraction';
import { inKey, numberName, tonicShift, vnName } from '../../src/model/pitch';
import { noteName, Session } from '../../src/playback/session';
import { cfg } from './helpers';

/** PNG 8 bit xám hoặc RGB(A), đủ cho ảnh trong thư mục thử */
function png(path: string): Gray {
  const b = readFileSync(path), w = b.readUInt32BE(16), h = b.readUInt32BE(20), kind = b[25]!, n = { 0: 1, 2: 3, 4: 2, 6: 4 }[kind]; if (b[24] !== 8 || !n) throw new Error('PNG lạ');
  const data: Buffer[] = []; for (let i = 8; i < b.length; ) { const l = b.readUInt32BE(i); if (b.toString('latin1', i + 4, i + 8) === 'IDAT') data.push(b.subarray(i + 8, i + 8 + l)); i += l + 12; }
  const raw = inflateSync(Buffer.concat(data)), W = w * n, px = new Uint8Array(W * h), d = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { const f = raw[y * (W + 1)]!; for (let x = 0; x < W; x++) {
    const A = x >= n ? px[y * W + x - n]! : 0, B = y ? px[(y - 1) * W + x]! : 0, C = y && x >= n ? px[(y - 1) * W + x - n]! : 0, p = A + B - C, pa = Math.abs(p - A), pb = Math.abs(p - B), pc = Math.abs(p - C);
    px[y * W + x] = raw[y * (W + 1) + 1 + x]! + [0, A, B, (A + B) >> 1, pa <= pb && pa <= pc ? A : pb <= pc ? B : C][f]!;
  } }
  for (let i = 0; i < d.length; i++) d[i] = n < 3 ? px[i * n]! : (px[i * n]! + px[i * n + 1]! + px[i * n + 2]!) / 3;
  return { w, h, d };
}
const show = (n: Num) => (n.triplet ? '3[' : '') + (n.slurStart ? '(' : '') + (n.acc ?? '') + n.digit + (n.octave > 0 ? "'" : ',').repeat(Math.abs(n.octave)) + '_'.repeat(n.lines) + n.after.join('') + (n.tie ? '~' : '') + (n.slurStop ? ')' : '');
const text = (p: JianpuPage) => p.rows.map((r) => cells(r).map((c) => c.nums.map(show).join(' ')).join(' | '));
const page = readJianpu(png('tests/fixtures/omr/nhac-so.png'))!, made = jianpuToXml([page], 'Bài thử', [{ w: 1240, h: 900 }]), score = parseScore(made.xml);

describe('đọc ảnh nhạc số', () => {
  it('đọc đúng giọng, nhịp, tốc độ và từng dấu', () => {
    expect(page.head).toEqual({ tonic: 'bB', time: { beats: 3, beatType: 4 }, tempo: 96 });
    expect(text(page)).toEqual([
      '5,_ 1_ | 3 3 2_ 1_ | 5- 5_ 6_ | 5 (4 3) | 2- 5,_ 1_', "3 3 2_ 1_ | 1'- 7_ 6_ | 5. #4_ 5 | 5- 0",
      "6 6 1'_ 6_ | 5 5 3 | 3[4_ 3_ 2_ 1 6,_. 1__ | 2~ 2 5,", "3_. 4__ 5 1' | b7 6 5__ 4__ 3_ | 2. 7,_ 5, | 1--",
    ]);
    const f = pageFit(page); expect([f.beats, f.ok, f.all]).toEqual([3, 16, 17]); // ô lấy đà thiếu phách là đúng
  });
  it('ảnh nghiêng, ngả màu và nhỏ hơn vẫn đọc được', () => {
    const g = png('tests/fixtures/omr/nhac-so.png'), w = 1000, h = 740, d = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x * 1.24, Y = y * 1.24 + (x - 500) * 0.02, a = Math.floor(X), b = Math.floor(Y), u = X - a, v = Y - b, q = (i: number, j: number) => (i < 0 || j < 0 || i >= g.w || j >= g.h ? 255 : g.d[j * g.w + i]!); d[y * w + x] = ((1 - v) * ((1 - u) * q(a, b) + u * q(a + 1, b)) + v * ((1 - u) * q(a, b + 1) + u * q(a + 1, b + 1))) * (0.55 + (0.3 * x) / w) + 20; }
    const p = readJianpu({ w, h, d })!; expect(text(p)).toEqual(text(page)); expect(p.head.tonic).toBe('bB');
  });
  it('bản khuông năm dòng và trang trắng không bị nhận nhầm', () => {
    expect(readJianpu(png('tests/fixtures/omr/tiet-tau-tong-hop.png'))).toBeNull();
    expect(readJianpu({ w: 400, h: 300, d: new Uint8Array(120000).fill(255) })).toBeNull();
  });
});
describe('nhạc số thành bản nhạc của app', () => {
  it('1 là Đồ khi xướng, tiếng đàn đúng giọng Si giáng', () => {
    const n = score.notes; expect(score.warnings.filter((w) => w.severe)).toEqual([]);
    expect(n.slice(0, 5).map((x) => vnName(x.written!, false))).toEqual(['Sol', 'Đô', 'Mi', 'Mi', 'Rê']);
    expect(n.slice(0, 5).map((x) => x.midi)).toEqual([53, 58, 62, 62, 60]); // Fa3, Si♭3, Rê4
    expect(score.measures).toHaveLength(17); expect(score.measures[0]!.pickup).toBe(true); expect(score.measures[0]!.time.label).toBe('3/4'); expect(score.tempos[0]!.qpm).toBe(96);
    expect(score.measures[9]!.repeatStart).toBe(true); expect(score.measures[16]!.repeatEnd).toBe(2);
    expect(made.map.every((m) => m && !m.doubt && m.w > 4)).toBe(true); expect(made.info.systems).toHaveLength(4);
    expect(autofix(made.xml, made.map).guess.every((g) => !g)).toBe(true);
  });
  it('chùm ba, nốt nối, dấu hóa', () => {
    const m = (i: number) => score.notes.filter((x) => x.measure === i);
    expect(m(11).map((x) => num(x.dur))).toEqual([1 / 3, 1 / 3, 1 / 3, 1, 0.75, 0.25].map((x) => expect.closeTo(x, 6)));
    expect(m(12).map((x) => [x.tieStart, x.tieStop])).toEqual([[true, false], [false, true], [false, false]]);
    expect(m(7).map((x) => vnName(x.written!, false))).toEqual(['Sol', 'Fa♯', 'Sol']); expect(vnName(m(14)[0]!.written!, false)).toBe('Si♭');
  });
  it('trường độ: gạch ngân, chấm, gạch chân, chùm ba', () => {
    const n = (o: Partial<Num>): Num => ({ digit: 1, octave: 0, lines: 0, after: [], acc: null, sure: 1, box: { x: 0, y: 0, w: 1, h: 1 }, ...o });
    expect(lengths([n({ after: ['-', '-'] }), n({ after: ['.'] }), n({ lines: 1, after: ['.'] }), n({ lines: 2 }), n({ after: ['.', '.'] }), n({ after: ['-', '.'] })])).toEqual([3, 1.5, 0.75, 0.25, 1.75, 3]);
    expect(total([n({ lines: 1, triplet: true }), n({ lines: 1 }), n({ lines: 1 })])).toBeCloseTo(1);
  });
  it('dòng hết mà chưa có vạch thì nối với ô đầu dòng sau', () => {
    const n = (digit: number, x: number, o: Partial<Num> = {}): Num => ({ digit, octave: 0, lines: 0, after: [], acc: null, sure: 1, box: { x, y: 0, w: 10, h: 20 }, ...o }), bar = (x: number) => ({ x, double: false, repeatEnd: false, repeatStart: false });
    const row = (y: number, nums: Num[], bars: number[]) => ({ box: { x: 0, y, w: 400, h: 40 }, nums, bars: bars.map(bar), times: [], endings: [], joined: false });
    const p: JianpuPage = { size: 20, head: { tonic: 'G', time: { beats: 3, beatType: 4 }, tempo: null }, rows: [row(0, [n(5, 10, { octave: -1 }), n(1, 60, { after: ['-'] }), n(3, 110), n(3, 160, { after: ['-'] })], [40, 140]), row(100, [n(2, 10), n(1, 60, { after: ['-', '-'] })], [40, 200])] };
    const s = parseScore(jianpuToXml([p], '', [{ w: 400, h: 200 }]).xml); expect(s.measures.map((m) => num(m.length))).toEqual([1, 3, 3, 3]); expect(s.warnings.filter((w) => w.severe)).toEqual([]);
  });
});
describe('đọc theo số 1 2 3', () => {
  it('chủ âm của mọi hóa biểu là số 1', () => {
    const names = ['Đô♭', 'Sol♭', 'Rê♭', 'La♭', 'Mi♭', 'Si♭', 'Fa', 'Đô', 'Sol', 'Rê', 'La', 'Mi', 'Si', 'Fa♯', 'Đô♯'];
    names.forEach((name, i) => { const t = tonicShift(i - 7), from = { step: 'C', alter: 0, octave: 4 } as const, midi = 60 + t.chromatic; const p = { step: 'CDEFGAB'[(t.diatonic + 7) % 7] as 'C', octave: 4 + Math.floor(t.diatonic / 7), alter: name.endsWith('♭') ? -1 : name.endsWith('♯') ? 1 : 0 }; expect(vnName(p, false)).toBe(name); expect(inKey(p, i - 7)).toEqual(from); expect(midi).toBeGreaterThan(55); });
    expect(keyShift('bB')).toEqual({ chromatic: -2, diatonic: -1 }); expect(keyShift('#F')).toEqual({ chromatic: 6, diatonic: 3 }); expect(keyShift('G')).toEqual({ chromatic: 7, diatonic: 4 });
  });
  it('bản nhạc nốt giọng Sol: Sol hiện là 1 và hát là đồ, tiếng đàn không đổi', () => {
    const note = (s: string, o: number) => `<note><pitch><step>${s}</step><octave>${o}</octave></pitch><duration>1</duration></note>`;
    const s = parseScore(`<score-partwise><part-list><score-part id="P1"><part-name>A</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>1</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time></attributes>${note('G', 4)}${note('B', 4)}${note('D', 4)}${note('F', 5)}</measure></part></score-partwise>`);
    const run = (nameBy: 'written' | 'number') => { const x = new Session(s, cfg({ to: 0, nameBy })); return { names: x.sing.map((n) => noteName(n, x.cfg)), sung: x.at(0)!.events.flatMap((e) => (e.p.kind === 'sing' ? [[e.p.syl, e.p.midi]] : [])) }; };
    expect(run('written')).toEqual({ names: ['Sol4', 'Si4', 'Rê4', 'Fa5'], sung: [['sol', 67], ['si', 71], ['re', 62], ['fa', 77]] });
    expect(run('number')).toEqual({ names: ['1', '3', '5\u0323', '♭7'], sung: [['do', 67], ['mi', 71], ['sol', 62], ['si', 77]] });
    expect(numberName({ step: 'A', alter: 1, octave: 5 })).toBe('♯6\u0307');
  });
});

describe('khôi phục nét mực', () => {
  it('không sửa bản in rõ hoặc trang trắng', () => {
    const g = png('tests/fixtures/omr/nhac-so.png');
    expect(restoreInk(g.d, g.w, g.h)).toBe(false);
    expect(restoreInk(new Uint8Array(5000).fill(250), 100, 50)).toBe(false);
  });
  it('đọc lại bản nhạc mờ dưới bóng nghiêng, khớp nốt và dấu với bản rõ', () => {
    const g = png('tests/fixtures/omr/nhac-so.png');
    g.d = g.d.map((v, i) => Math.round(128 + 72 * (i % g.w) / g.w + 34 * v / 255));
    expect(readJianpu(g)).toBeNull();
    expect(restoreInk(g.d, g.w, g.h)).toBe(true);
    const restored = readJianpu(g)!;
    expect(text(restored)).toEqual(text(page));
    expect(restored.head).toEqual(page.head);
  });
});

it('giữ số chỉ nhịp đọc được dù nhiều ô có tổng trường độ khác', () => {
  const conflict = structuredClone(page);
  conflict.head.time = { beats: 4, beatType: 4 };
  const result = jianpuToXml([conflict], 'Đối chiếu', [{ w: 1240, h: 900 }]);
  expect(parseScore(result.xml).measures[0]!.time.label).toBe('4/4');
  expect(result.map.some((m) => m?.doubt)).toBe(true);
});
