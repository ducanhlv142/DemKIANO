import { expect, it } from 'vitest';
import { cfg, note, session, wrap } from './helpers';
import { Session } from '../../src/playback/session';
import { parseScore } from '../../src/importer/parseScore';
import { beatsLeft, currentLine, showBeats } from '../../src/playback/guide';
import { schedule } from '../../src/audio/synth';
import type { Mixer } from '../../src/audio/synth';

const read = { readingOnly: true } as const;
it.each([
  'tranh-luot-day',
  'sao-vao-lai',
  'trong-co-ban',
  'piano-hai-khuong',
  'guitar-hop-am',
  'clarinet-si-giang',
  'tiet-tau-tong-hop',
])('V1 only schedules voice or pulse, even with old preferences: %s', (id) => {
  const s = session(id, {
    ...read,
    mode: 'echo',
    countBars: 1,
    modelInPlay: true,
    followInstrument: true,
    melodyOnly: true,
    timbre: 'tranh',
    tuning: [60, 62, 64, 67, 69, 72],
    vocals: 'both',
  });
  expect(s.sweeps).toHaveLength(0);
  const events = [0, 1, 2, 3].flatMap((i) => s.at(i)!.events);
  expect(events.every((e) => ['sing', 'click', 'count'].includes(e.p.kind) && !['model', 'accomp'].includes(e.layer))).toBe(true);
  expect(events.some((e) => e.layer === 'sing')).toBe(true);
  expect(events.every((e) => e.p.kind !== 'sing' || e.p.vocalOnly)).toBe(true);
});
it('missing data and out of range notes cannot leak an oscillator into V1', () => {
  const m = { bus: { sing: {} }, voice: 'nu', shift: 0, bank: { voices: new Map() } } as unknown as Mixer;
  const p = { kind: 'sing', midi: 35, syl: 'do', vocalOnly: true } as const;
  expect(schedule(m, 'sing', p, 0, 1)).toBeNull();
  m.bank!.voices.set('nu', { id: 'nu', low: 50, high: 70, syl: {} as never });
  expect(schedule(m, 'sing', p, 0, 1)).toBeNull();
});
it('guitar chords display one selected pitch and match the sung line', () => {
  for (const chordPick of ['low', 'high'] as const) {
    const a = session('guitar-hop-am', { ...read, chordPick });
    expect(a.practice.length).toBeLessThan(a.perf.notes.length);
    expect(a.practice.map((n) => n.midi)).toEqual(a.at(0)!.events.flatMap((e) => (e.p.kind === 'sing' ? [e.p.midi] : [])));
  }
});
it('backing only follows backing rests even if the main voice keeps singing', () => {
  const sc = parseScore(
    wrap([
      '<sound tempo="60"/>' +
        note('C', 4, 8, '<voice>1</voice>') +
        '<backup><duration>8</duration></backup><note><rest/><duration>3</duration><voice>2</voice></note>' +
        note('G', 3, 5, '<voice>2</voice>'),
    ]),
  );
  const s = new Session(sc, cfg({ ...read, vocals: 'backing', to: 0, countMode: 'rests' }));
  expect(s.practice[0]).toMatchObject({ voice: '2', t: 1.5 });
  expect(s.rests[0]).toMatchObject({ t: 0, end: 1.5 });
  expect(
    s
      .at(0)!
      .events.filter((e) => e.layer === 'count')
      .map((e) => [e.t, e.d]),
  ).toEqual([
    [0, 1],
    [1, 0.5],
  ]);
  expect(beatsLeft(s.perf.beats, 0, 0, 1.5)).toBe('1 ½');
  expect(currentLine(s.practice, 1.49).now).toHaveLength(0);
  expect(currentLine(s.practice, 1.5).now[0]?.midi).toBe(55);
});
it('a selected silent line never changes roles after shortening the loop', () => {
  const sc = parseScore(
    wrap([
      note('C', 4, 8, '<voice>1</voice>') + '<backup><duration>8</duration></backup>' + note('G', 3, 8, '<voice>2</voice>'),
      note('C', 4, 8, '<voice>1</voice>'),
    ]),
  );
  const s = new Session(sc, cfg({ ...read, vocals: 'backing', from: 1, to: 1 }));
  expect(s.practice).toHaveLength(0);
  expect(s.vocals.mode).toBe('backing');
  expect(s.at(0)!.events.some((e) => e.layer === 'sing')).toBe(false);
  expect(s.perf.notices.join(' ')).toContain('nghỉ');
});
it('return count only on the last four beats, never the final empty bar', () => {
  const s = session('kiem-tra-nhip', { ...read, countMode: 'return' });
  expect(
    s
      .at(0)!
      .events.filter((e) => e.layer === 'count')
      .map((e) => e.t),
  ).toEqual([8, 9, 10, 11]);
  const tail = session('kiem-tra-nhip', { ...read, countMode: 'return', to: 2 });
  expect(tail.at(0)!.events.filter((e) => e.layer === 'count')).toHaveLength(0);
});
it('fractional beat labels cover compound time, triplets and pickups', () => {
  const s = session('nhip-6-8', read);
  expect(beatsLeft(s.perf.beats, 0, 0, 1 / 3)).toBe('⅓');
  expect(showBeats(2.75)).toBe('2 ¾');
  const a = new Session(parseScore(wrap(['<sound tempo="60"/>' + note('C', 4, 1), note('D', 4, 8)])), cfg({ ...read, to: 1 }));
  expect(beatsLeft(a.perf.beats, 0, 0, 0.5)).toBe('½');
});
it('written tie without sound tag sustains once; explicit sound ties win', () => {
  const xml = (type: string) => note('D', 4, 8, '<notations><tied type="' + type + '"/></notations>');
  const a = new Session(parseScore(wrap([xml('start'), xml('continue'), xml('stop')])), cfg({ ...read, to: 2 }));
  expect(a.sing).toHaveLength(1);
  expect(a.sing[0]!.src).toHaveLength(3);
  expect(a.at(0)!.events.filter((e) => e.layer === 'sing')).toHaveLength(1);
});
it('missing tempo is flagged and the first later change stays at its own position', () => {
  const a = parseScore(wrap([note('G', 4, 8), '<sound tempo="120"/>' + note('D', 4, 8)], ''));
  expect(a.tempos.map((t) => [t.measure, t.qpm])).toEqual([
    [0, 80],
    [1, 120],
  ]);
  expect(a.warnings.some((w) => w.severe && w.text.includes('4/4'))).toBe(true);
});
it.each([
  note('C', 4, 0),
  note('C', 4, 2, '<staff>0</staff>'),
  '<note><duration>1</duration></note>',
  note('G', 4, 4).replace('<pitch>', '<chord/><pitch>'),
])('invalid input never becomes a guessed pitch or rest: %s', (n) => {
  expect(() => parseScore(wrap([n, note('D', 4, 2)]))).toThrow(/Ô 1/);
});
