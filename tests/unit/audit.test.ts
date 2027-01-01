import { it, expect } from 'vitest';
import { cfg, wrap, note } from './helpers';
import { Session } from '../../src/playback/session';
import { parseScore } from '../../src/importer/parseScore';
const bpm = '<sound tempo="60"/>',
  back = '<backup><duration>8</duration></backup>';
const n = (v: number, step = 'C', d = 8, t = '') =>
  note(step, 4, d, (t ? '<tie type="' + t + '"/>' : '') + '<voice>' + v + '</voice>');
const s = (ms: string[], vocals: 'main' | 'both' = 'main') =>
  new Session(parseScore(wrap(ms)), cfg({ countBars: 1, to: ms.length - 1, vocals }));
it('pickup eighth at 60', () => {
  const a = s([bpm + n(1, 'D', 1), n(1)]);
  expect(a.count!.dur + a.perf.measures[1]!.t).toBe(8);
});
it('pickup three eighths at 60', () => {
  const a = s([bpm + n(1, 'D', 3), n(1)]);
  expect(a.count!.dur + a.perf.measures[1]!.t).toBe(8);
});
it('unison ties', () => {
  const a = s(
    [bpm + n(1, 'C', 8, 'start') + back + n(2, 'C', 8, 'start'), n(1, 'C', 8, 'stop') + back + n(2, 'C', 8, 'stop')],
    'both',
  );
  expect(a.perf.notes.map((x) => [x.voice, x.d, x.src.map((y) => y.note.voice)])).toEqual([
    ['1', 8, ['1', '1']],
    ['2', 8, ['2', '2']],
  ]);
});
it('main sings only voice 1 across rests', () => {
  const ms = [bpm + '<note><rest/><duration>2</duration><voice>1</voice></note>' + n(1, 'G', 6) + back + n(2, 'C')];
  expect(s(ms).sing.map((x) => x.voice)).toEqual(['1']);
});
it('duet keeps lead after rest', () => {
  const ms = [bpm + '<note><rest/><duration>2</duration><voice>1</voice></note>' + n(1, 'G', 6) + back + n(2, 'C')];
  expect(s(ms, 'both').sing.map((x) => x.voice)).toEqual(['1']);
});
it('malformed octave should reject', () => {
  expect(() => s([n(1).replace('<octave>4</octave>', '<octave/>')])).toThrow();
});
it('duet mode changing must not switch lead', () => {
  const ms = [bpm + n(2, 'C') + back + n(1, 'G')];
  expect(s(ms, 'both').sing.map((x) => x.midi)).toEqual(s(ms).sing.map((x) => x.midi));
});
it('octave zero is valid when explicitly supplied', () => {
  expect(s([n(1).replace('<octave>4</octave>', '<octave>0</octave>')]).perf.notes[0]!.midi).toBe(12);
});
it('6/8 pickup', () => {
  const score = parseScore(
    wrap(['<sound tempo="90"/>' + n(1, 'C', 1), n(1, 'D', 6)], '<time><beats>6</beats><beat-type>8</beat-type></time>'),
  );
  const a = new Session(score, cfg({ to: 1, countBars: 1 }));
  expect(a.count!.dur + a.perf.measures[1]!.t).toBeCloseTo(4);
});
it('explicit voice preserves rest', () => {
  const ms = [bpm + '<note><rest/><duration>2</duration><voice>1</voice></note>' + n(1, 'G', 6) + back + n(2, 'C')];
  const a = new Session(parseScore(wrap(ms)), cfg({ to: 0, staff: 1, voice: '1', vocals: 'both' }));
  expect(a.sing.map((x) => [x.voice, x.t])).toEqual([['1', 1]]);
});
