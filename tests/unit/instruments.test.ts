import { expect, it } from 'vitest';
import { Session } from '../../src/playback/session';
import { parseScore } from '../../src/importer/parseScore';
import { demoStrings, parseStrings, stringNames } from '../../src/playback/tranh';
import { matchingPart, PROFILES } from '../../src/ui/profiles';
import { cfg, sample, session, sampleXml, note, wrap } from './helpers';

const tuning = demoStrings(16);
it('Á lên, xuống chỉ qua dây thật, giữ đích, nhịp và giọng hát', () => {
  const a = session('tranh-luot-day', { timbre: 'tranh', tuning });
  const seg = a.at(0)!;
  const tones = seg.events.filter((e) => e.layer === 'model');
  expect(tones.map((e) => e.p.kind === 'tone' && e.p.midi)).toEqual([60, 62, 64, 67, 69, 72, 72, 69, 67, 64, 62, 60]);
  expect(tones[5]!.t).toBeCloseTo(60 / 72, 8);
  expect(tones[11]!.t).toBeCloseTo((5 * 60) / 72, 8);
  expect(seg.dur).toBeCloseTo((8 * 60) / 72, 8);
  expect(seg.events.filter((e) => e.layer === 'sing')).toHaveLength(4);
  expect(a.sweeps.map((s) => s.up)).toEqual([true, false]);
});
it('không lướt khi thiếu dây, sai nhạc cụ, hoặc thiếu ký hiệu đích', () => {
  for (const t of [undefined, [60, 62, 64]]) {
    const a = session('tranh-luot-day', { timbre: 'tranh', tuning: t });
    expect(a.sweeps).toHaveLength(0);
    expect(a.perf.notices.length).toBeGreaterThan(0);
  }
  expect(session('tranh-luot-day', { timbre: 'violin', tuning }).sweeps).toHaveLength(0);
  const sc = parseScore(sampleXml('tranh-luot-day').replaceAll('type="stop" number="1"', 'type="stop" number="2"'));
  expect(new Session(sc, cfg({ to: 1, timbre: 'tranh', tuning })).sweeps).toHaveLength(0);
});
it('cho phép dây riêng, giữ dấu hóa, loại lỗi nhập', () => {
  expect(parseStrings('C4 D4 Eb4 F#4 G4 B♭4 C5')).toEqual([60, 62, 63, 66, 67, 70, 72]);
  for (const n of [16, 17, 19, 21]) expect(parseStrings(stringNames(demoStrings(n)))).toEqual(demoStrings(n));
  for (const x of ['C4 C4', 'C4 D', 'G5 G4', 'C4 Db4 Z2', '']) expect(parseStrings(x)).toBeNull();
});
it('ưu tiên đúng phần đàn, giọng bè và mẫu giữ nguyên cao độ', () => {
  const sc = sample('sao-vao-lai');
  expect(matchingPart(sc, 'piano')).toBe(1);
  expect(matchingPart(sc, 'sao')).toBe(0);
  for (const profile of PROFILES) {
    const a = new Session(sc, cfg({ to: 11, followInstrument: true, timbre: profile.timbre }));
    const tones = a.at(0)!.events.filter((e) => e.p.kind === 'tone');
    expect(tones.some((e) => e.layer === 'accomp')).toBe(true);
    expect(tones.every((e) => e.p.kind === 'tone' && e.p.timbre === profile.timbre)).toBe(true);
    expect(tones.map((e) => e.p.kind === 'tone' && e.p.midi)).toEqual(a.perf.notes.map((n) => n.midi));
  }
});
it('khi tập trống từ bài có cao độ, mỗi hợp âm chỉ gõ một lần', () => {
  const a = session('guitar-hop-am', { rhythmOnly: true });
  expect(a.at(0)!.events.filter((e) => e.p.kind === 'perc')).toHaveLength(new Set(a.practice.map((n) => n.t)).size);
  expect(a.at(0)!.events.some((e) => e.layer === 'sing')).toBe(false);
});
it('lấy đà nửa phách không click thừa, chia nhỏ đúng lúc vào bài', () => {
  const a = new Session(
    parseScore(wrap(['<sound tempo="60"/>' + note('C', 4, 1), note('D', 4, 8)])),
    cfg({ to: 1, countBars: 1, subdivide: true }),
  );
  expect(a.count!.events.every((e) => e.t + e.d <= a.count!.dur)).toBe(true);
  expect(
    a
      .at(1)!
      .events.filter((e) => e.layer === 'click' && e.t === 0)
      .map((e) => e.p),
  ).toEqual([{ kind: 'click', accent: 0 }]);
});
it('giai điệu piano trên đàn tranh giữ nguyên bản gốc và không thêm bè', () => {
  const a = session('piano-hai-khuong', { timbre: 'tranh', melodyOnly: true, singStaff: 1 });
  const ev = a.at(0)!.events;
  expect(a.perf.notes.some((n) => n.staff === 2)).toBe(true);
  expect(a.practice.every((n) => n.staff === 1)).toBe(true);
  expect(ev.some((e) => e.layer === 'accomp')).toBe(false);
  expect(ev.filter((e) => e.layer === 'model').map((e) => e.t)).toEqual(a.sing.map((n) => n.t));
});
