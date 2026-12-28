import { describe, expect, it } from 'vitest';
import { Engine, type Clock } from '../../src/audio/engine';
import type { Layer, Payload } from '../../src/playback/session';
import type { Handle } from '../../src/audio/synth';
import { session } from './helpers';

class Fake implements Clock {
  time = 0;
  log: (Handle & { layer: Layer; p: Payload; stopped: number | null })[] = [];
  now() { return this.time; }
  play(layer: Layer, p: Payload, start: number, end: number) {
    const h = { layer, p, start, end, stopped: null as number | null, setEnd(e: number) { h.end = e; }, stop(n: number) { h.stopped = n; h.end = Math.min(h.end, n); } };
    this.log.push(h); return h;
  }
  /** Những tiếng thực sự kêu (không bị hủy trước khi bắt đầu) */
  heard(layer: Layer) { return this.log.filter((h) => h.layer === layer && (h.stopped === null || h.stopped > h.start)); }
}
const run = (e: Engine, c: Fake, sec: number, step = 0.025) => { const to = c.time + sec; while (c.time < to - 1e-9) { c.time = Math.min(to, c.time + step); e.pump(); } };

describe('bộ lập lịch', () => {
  it('hẹn âm đúng mốc tuyệt đối dù bơm lịch không đều', () => {
    const c = new Fake(), e = new Engine(c), s = session('kiem-tra-nhip', { countBars: 1 });
    e.start((i) => s.at(i), 1, 0, 0, 0);
    for (const d of [0.01, 0.15, 0.04, 0.17]) for (let i = 0; i < 60; i++) { c.time += d; e.pump(); }
    expect(c.heard('model').map((h) => +h.start.toFixed(9))).toEqual([4, 5, 5.5, 6, 16, 17, 18]);
    expect(c.heard('click')).toHaveLength(20);
  });
  it('120 BPM: mọi mốc giảm một nửa', () => {
    const c = new Fake(), e = new Engine(c), s = session('kiem-tra-nhip');
    e.start((i) => s.at(i), 2, 0, 0, 0); run(e, c, 10);
    expect(c.heard('model').map((h) => h.start)).toEqual([0, 0.5, 0.75, 1, 6, 6.5, 7]);
    expect(e.playing).toBe(false);
  });
  it('giảm tốc giữa nốt ngân: nốt kéo dài thêm, không phát lại, không nhân đôi', () => {
    const c = new Fake(), e = new Engine(c), s = session('kiem-tra-nhip');
    e.start((i) => s.at(i), 1, 0, 0, 0); run(e, c, 3);
    e.update(0.5); // Fa4 vào ở giây 2, còn 1 giây nhạc → thành 2 giây
    run(e, c, 20);
    const fa = c.heard('model').filter((h) => h.p.kind === 'tone' && h.p.midi === 65);
    expect(fa).toHaveLength(1); expect(fa[0]!.end).toBeCloseTo(5, 6);
    expect(c.heard('model')[4]!.start).toBeCloseTo(3 + 9 * 2, 6);
    const clicks = c.heard('click').map((h) => h.start);
    expect(clicks.slice(0, 6).map((x) => +x.toFixed(6))).toEqual([0, 1, 2, 3, 5, 7]);
  });
  it('dừng giữa lượt mẫu rồi tiếp tục đúng chỗ, ngân nốt phần còn lại', () => {
    const c = new Fake(), e = new Engine(c), s = session('kiem-tra-nhip', { mode: 'echo', countBars: 1 });
    e.start((i) => s.at(i), 1, 0, 0, 0); run(e, c, 7);
    const p = e.stop()!;
    expect(p.seg.kind).toBe('demo'); expect(p.t).toBeCloseTo(3, 6);
    expect(c.log.filter((h) => h.end > c.time + 1e-9)).toHaveLength(0);
    c.log = []; c.time = 100;
    e.start((i) => s.at(i), 1, p.index, p.t, 0); run(e, c, 1.05);
    expect(c.heard('model')[0]).toMatchObject({ start: 100, end: 101 });
    expect(e.position()!.seg.kind).toBe('demo');
  });
  it('50 vòng bốn ô ở 60: đếm lại mỗi vòng hết 1000 giây, chỉ đếm vòng đầu hết 804 giây', () => {
    for (const [recount, total] of [[true, 1000], [false, 804]] as const) {
      const c = new Fake(), e = new Engine(c), s = session('kiem-tra-nhip', { loop: true, countBars: 1, recount });
      e.start((i) => s.at(i), 1, 0, 0, 0); run(e, c, total + 1, 0.1);
      const first = c.heard('model').filter((h) => h.p.kind === 'tone' && h.p.midi === 60).map((h) => h.start), lap = recount ? 20 : 16;
      expect(first.slice(0, 50).map((x) => +x.toFixed(6))).toEqual(Array.from({ length: 50 }, (_, k) => 4 + k * lap));
      expect(first[49]! + 16).toBeCloseTo(total, 6);
      expect(c.heard('click').filter((h) => h.start < total - 1e-6)).toHaveLength(total);
    }
  });
  it('lặp 50 lần không trôi, không nhân đôi, không giữ rác', () => {
    const c = new Fake(), e = new Engine(c), s = session('kiem-tra-nhip', { from: 0, to: 0, loop: true, countBars: 1 });
    e.start((i) => s.at(i), 1.37, 0, 0, 0);
    run(e, c, (50 * 8) / 1.37, 0.05);
    const starts = c.heard('model').filter((h) => h.p.kind === 'tone' && h.p.midi === 60).map((h) => h.start);
    expect(starts.length).toBeGreaterThanOrEqual(50);
    starts.forEach((t, i) => expect(t).toBeCloseTo((4 + 8 * i) / 1.37, 6));
    expect(e.pending).toBeLessThan(20);
  });
  it('tắt lớp giữa chừng thì ngắt tiếng đang ngân của lớp đó, phách vẫn đều', () => {
    const c = new Fake(), e = new Engine(c);
    const a = session('kiem-tra-nhip', { mode: 'echo', modelInPlay: true }), b = session('kiem-tra-nhip', { mode: 'echo' });
    e.start((i) => a.at(i), 1, 1, 0, 0); run(e, c, 2.5);
    e.update(1, (i) => b.at(i)); run(e, c, 5);
    expect(c.heard('model')).toHaveLength(4);
    expect(c.log.filter((h) => h.layer === 'model').at(-1)!.stopped).toBeCloseTo(2.5, 6);
    expect(c.heard('click').slice(0, 7).map((h) => +h.start.toFixed(6))).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});
