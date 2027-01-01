import { SPEED } from '../config';
import type { Layer, Payload, Segment } from '../playback/session';
import type { Handle } from './synth';

/** Đồng hồ và đầu ra âm thanh; tách ra để thử bộ lập lịch bằng đồng hồ giả. */
export interface Clock { now(): number; play(layer: Layer, p: Payload, start: number, end: number): Handle | null }
export interface Position { index: number; seg: Segment; t: number }
interface Live { index: number; seg: Segment; origin: number; ptr: number; /** t lúc vào lượt */ from: number }
const eventKey = (layer: Layer, t: number, p: Payload) => layer + t + (p.kind === 'sing' ? (p.backing ? 'h' : 's') + p.midi : '');
interface Sound extends Handle { key: string; live: Live; t1: number; d1: number; layer: Layer; resumed: boolean }

const AHEAD = 0.18;

/**
 * Bộ lập lịch. Thời gian trong lượt (t, giây ở tốc độ gốc) và đồng hồ âm thanh liên hệ tuyến tính:
 * ctx = origin + t / scale. Mỗi âm được hẹn bằng thời điểm tuyệt đối tính từ công thức này nên không trôi.
 */
export class Engine {
  private live: Live[] = [];
  private sounds = new Set<Sound>();
  private scale = 1;
  private get: (i: number) => Segment | null = () => null;
  private ended = false;
  private entry: { index: number; t: number } | null = null;
  playing = false;
  onEnd: (() => void) | null = null;
  constructor(private readonly clock: Clock) {}

  start(get: (i: number) => Segment | null, scale: number, index = 0, t = 0, delay = 0.08) {
    this.stop(); this.entry = null;
    const seg = get(index);
    if (!seg) return;
    this.get = get; this.scale = clamp(scale); this.playing = true; this.ended = false;
    const origin = this.clock.now() + delay - t / this.scale;
    const live: Live = { index, seg, origin, ptr: 0, from: t };
    this.live = [live];
    if (t > 0) this.enter(live, t);
    this.pump();
  }
  /** Sau lượt đang chuẩn bị phát, vào lượt `index` tại giây t thay vì từ đầu lượt. */
  skipInto(index: number, t: number) { this.entry = t > 0 ? { index, t } : null; }
  /** Nốt đang ngân ngang qua điểm bắt đầu: phát phần còn lại. */
  private enter(l: Live, t: number) {
    while (l.ptr < l.seg.events.length && l.seg.events[l.ptr]!.t < t - 1e-9) {
      const e = l.seg.events[l.ptr++]!;
      if (e.t + e.d > t + 0.04 && (e.p.kind === 'sing' || e.p.kind === 'tone')) this.emit(l, e.layer, e.p, t, e.t + e.d - t, true);
    }
  }
  private emit(l: Live, layer: Layer, p: Payload, t1: number, d1: number, resumed = false) {
    const s = l.origin + t1 / this.scale;
    const h = this.clock.play(layer, p, s, s + d1 / this.scale);
    if (h) this.sounds.add(Object.assign(h, { live: l, t1, d1, layer, resumed, key: eventKey(layer, t1, p) }));
  }
  /** Bổ sung lịch cho cửa sổ ngắn sắp tới. Gọi đều đặn; gọi trễ hay sớm không làm lệch nhịp. */
  pump() {
    if (!this.playing) return;
    const now = this.clock.now(), until = now + AHEAD;
    for (const s of this.sounds) if (s.end < now - 0.1) this.sounds.delete(s);
    while (this.live.length > 1 && this.endOf(this.live[0]!) < now - 0.5) this.live.shift();
    for (;;) {
      const l = this.live.at(-1)!;
      while (l.ptr < l.seg.events.length) {
        const e = l.seg.events[l.ptr]!;
        const at = l.origin + e.t / this.scale;
        if (at > until) return;
        l.ptr++;
        // Máy bị treo lâu: bỏ tiếng đã quá hạn thay vì dồn lại phát cùng lúc.
        if (at >= now - 0.03) this.emit(l, e.layer, e.p, e.t, e.d);
      }
      const end = this.endOf(l);
      if (end > until) return;
      const seg = this.ended ? null : this.get(l.index + 1);
      if (!seg) {
        this.ended = true;
        if (now >= end) { this.playing = false; this.onEnd?.(); }
        return;
      }
      const from = this.entry?.index === l.index + 1 ? this.entry.t : 0;
      const nl: Live = { index: l.index + 1, seg, origin: end - from / this.scale, ptr: 0, from };
      this.live.push(nl);
      if (from) { this.entry = null; this.enter(nl, from); }
    }
  }
  private endOf(l: Live) { return l.origin + l.seg.dur / this.scale; }
  private currentAt(time: number): Live | null {
    if (!this.live.length) return null;
    let cur = this.live[0]!;
    for (const l of this.live) if (l.origin + l.from / this.scale <= time + 1e-9) cur = l;
    return cur;
  }
  /** Vị trí đang nghe tại thời điểm `time` của đồng hồ âm thanh. */
  position(time = this.clock.now()): Position | null {
    const l = this.currentAt(time);
    return l && { index: l.index, seg: l.seg, t: Math.min(Math.max(l.from, (time - l.origin) * this.scale), l.seg.dur) };
  }
  /** Đổi tốc độ và/hoặc nội dung lượt mà không dừng: nốt đang ngân được dời điểm kết thúc. */
  update(scale: number, get?: (i: number) => Segment | null) {
    if (!this.playing) { this.scale = clamp(scale); return; }
    const now = this.clock.now(), cur = this.currentAt(now)!;
    const t = (now - cur.origin) * this.scale;
    this.scale = clamp(scale);
    cur.origin = now - t / this.scale;
    if (get) {
      this.get = get;
      const seg = get(cur.index);
      if (seg && seg.kind === cur.seg.kind && Math.abs(seg.dur - cur.seg.dur) < 1e-6) cur.seg = seg;
    }
    this.live = [cur]; this.ended = false;
    const keep = new Set(cur.seg.events.map((e) => eventKey(e.layer, e.t, e.p)));
    for (const s of [...this.sounds]) {
      if (s.start > now) { s.stop(now); this.sounds.delete(s); }
      else if (s.live !== cur) continue;
      else if (get && !s.resumed && !keep.has(s.key)) s.stop(now); // lớp vừa bị tắt khỏi lượt này
      else s.setEnd(cur.origin + (s.t1 + s.d1) / this.scale, now);
    }
    cur.ptr = cur.seg.events.findIndex((e) => cur.origin + e.t / this.scale > now);
    if (cur.ptr < 0) cur.ptr = cur.seg.events.length;
    this.pump();
  }
  stop(): Position | null {
    const p = this.playing ? this.position() : null;
    const now = this.clock.now();
    for (const s of this.sounds) if (s.end > now) s.stop(now);
    this.sounds.clear(); this.live = []; this.playing = false;
    return p;
  }
  get pending() { return this.sounds.size; }
}
const clamp = (s: number) => Math.min(SPEED.max, Math.max(SPEED.min, s));
