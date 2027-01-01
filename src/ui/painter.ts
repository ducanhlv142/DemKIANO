import { afterTime, currentLine, beatsLeft, showBeats } from '../playback/guide';
import type { Position } from '../audio/engine';
import { num } from '../model/fraction';
import { noteName, type Session } from '../playback/session';
import type { PerfNote } from '../playback/performance';
import { noteKey, xAt, type Layout } from './scoreLayout';

const set = (el: Element | null, v: string) => { if (el && el.textContent !== v) el.textContent = v; };
const LABEL = { count: 'Đếm lấy đà', demo: 'Nghe mẫu', play: 'Đến bạn chơi' } as const;

/** Tên hiển thị của các nốt vào cùng lúc trong phần tập. */
function chordName(ns: PerfNote[], s: Session): string {
  if (!ns.length) return '';
  if (ns[0]!.perc) return [...new Set(ns.map((n) => n.perc!.name))].join(' + ');
  const sorted = [...ns].sort((a, b) => a.midi! - b.midi!);
  return sorted.length > 3 ? `${noteName(sorted[0]!, s.cfg)} … ${noteName(sorted.at(-1)!, s.cfg)}` : sorted.map((n) => noteName(n, s.cfg)).join(' ');
}

/** Vẽ trực tiếp vào DOM theo đồng hồ âm thanh, không qua React. */
export class Painter {
  private layout: Layout | null = null;
  private scroller: HTMLElement | null = null;
  private lastSystem = -1;
  private lead = -1;
  private pool: HTMLElement[] = [];
  scrollLock = false;
  /** Tắt các chuyển động thêm khi người dùng chọn "Nhẹ". */
  lively = true;
  private parts = new Map<string, HTMLElement>();
  private beatAt = '';
  constructor(private overlay: () => HTMLElement | null, private hud: () => HTMLElement | null) {}
  setLayout(l: Layout | null, scroller: HTMLElement) { this.layout = l; this.scroller = scroller; this.lastSystem = -1; }
  reset() { this.lastSystem = -1; this.lead = -1; }

  paint(pos: Position | null, s: Session, scale: number) {
    const hud = this.hud(); if (!hud) return;
    const root = hud.parentElement!, stage = this.part(root, 'stage');
    const q = (n: string) => this.part(root, n);
    const mark = (k: string, v: string) => { for (const e of [hud, root, stage]) if (e && e.dataset[k] !== v) e.dataset[k] = v; };
    const seg = pos?.seg, t = pos?.t ?? 0, perf = s.perf;
    const music = seg && seg.kind !== 'count';
    // --- phách ---
    const beats = seg?.beats ?? perf.beats;
    const bi = Math.max(0, afterTime(beats,t)-1);
    const beat = beats[bi] ?? beats[0]!;
    const lamps = q('lamps')!;
    if (lamps.childElementCount !== beat.of) lamps.replaceChildren(...Array.from({ length: beat.of }, (_, i) => { const e = document.createElement('b'); e.textContent = String(i + 1); return e; }));
    const phase = seg ? Math.min(1, Math.max(0, (t - beat.t) / beat.d)) : 1;
    [...lamps.children].forEach((e, i) => { const on = !!seg && i === beat.n - 1; e.className = on ? 'on' : ''; (e as HTMLElement).style.setProperty('--p', on ? String(1 - phase) : '0'); });
    // Mỗi phách sàn diễn nháy một lần; chỉ chạm vào DOM khi sang phách mới
    const id = seg ? `${pos!.index}:${bi}` : '';
    if (stage && id !== this.beatAt) { this.beatAt = id; if (id) { stage.dataset.beat = stage.dataset.beat === 'a' ? 'b' : 'a'; stage.dataset.one = String(beat.n === 1); } else delete stage.dataset.beat; }
    // --- lượt ---
    mark('kind', seg?.kind ?? 'idle');
    this.say(q('turn'), !seg ? 'Sẵn sàng' : s.cfg.mode === 'steady' && seg.kind === 'play' ? 'Chơi cùng' : LABEL[seg.kind]);
    set(q('next'), !seg ? '' : seg.next ? `Kế tiếp: ${seg.next === 'demo' ? 'nghe mẫu' : s.cfg.mode === 'steady' ? (seg.kind === 'count' ? 'vào nhạc' : 'lặp lại') : seg.kind === 'play' ? 'bạn chơi lại' : 'đến bạn chơi'}` : 'Lượt cuối');
    // --- nốt ---
    const mine = s.practice;
    const solo = s.cfg.readingOnly && !s.cfg.rhythmOnly;
    const line = solo && music ? currentLine(mine,t) : null;
    const now = line?.now ?? (music ? mine.filter((n) => n.t <= t + 1e-6 && t < n.t + n.d - 1e-6) : []);
    const next = line?.next ?? (() => {
      const after = music ? mine[afterTime(mine,t)] : mine[0];
      return after ? mine.filter((n) => n.t === after.t) : [];
    })();
    const wrap = music && !next.length && seg.next ? mine.filter((n) => n.t === mine[0]?.t) : [];
    const lastRest = s.rests[afterTime(s.rests,t)-1];
    const rest = music && lastRest && t < lastRest.end - 1e-7 ? lastRest : undefined;
    const until = (to: number, from=beat.t) => beatsLeft(beats,bi,from,to);
    const duet = solo && s.vocals.mode === 'both';
    const harmony = duet && music ? currentLine(s.vocals.backing,t).now : [];
    let main: string, sub = '', state = '', hold = 0;
    if (!seg) { main = next.length ? chordName(next, s) : 'Nghỉ'; sub = !next.length ? 'Suốt đoạn tập' : s.vocals.mode === 'backing' ? 'Nốt đầu bè phụ' : 'Nốt đầu tiên'; }
    else if (seg.kind === 'count') { const first = beats[0]!, last = beats.at(-1)!;
      const fraction = last.d / first.d;
      const k = fraction < 0.9999 ? showBeats(beats.length - bi - 1 + fraction) : beats.length - bi; main = chordName(next, s); sub = `Vào sau ${k} phách`; state = 'ready'; if (next[0] && next[0].t > 0) sub = `Còn ${k} phách đếm, sau đó nghỉ rồi mới vào`; }
    else if (rest) {
      const k = rest.next ? until(rest.end,rest.t) : 0;
      main = rest.next ? chordName(mine.filter((n) => n.t === rest.next!.t), s) : 'Nghỉ';
      const last = beats[afterTime(beats,rest.end-1e-6)-1];
      state = rest.next && last && rest.end - t <= last.d * last.of + 1e-6 ? 'ready' : 'rest';
      sub = rest.next ? (state === 'ready' ? `Chuẩn bị! Vào lại sau ${k} phách` : `Nghỉ, vào lại sau ${k} phách`) : 'Nghỉ tới hết đoạn';
    } else {
      main = chordName(now, s); const n = now[0];
      if (n) { hold = 1 - (t - n.t) / n.d; const k = until(Math.max(...now.map((x) => x.t + x.d)),n.t); sub = `Ngân còn ${k} phách`; }
    }
    if (s.cfg.rhythmOnly && now.length) { main = now[0]!.perc?.name ?? 'Gõ'; sub = 'Theo tiết tấu'; }
    if (s.cfg.rhythmOnly && !now.length && next.length) main = next[0]!.perc?.name ?? 'Gõ';
    this.say(q('main'), main); set(q('sub'), sub); mark('long', String(main.length > 11));
    mark('state', state);
    q('hold')!.style.transform = `scaleX(${hold})`;
    set(q('then'), duet && music ? 'Bè · ' + (harmony.length ? chordName(harmony,s) : 'nghỉ') : s.cfg.rhythmOnly || rest || seg?.kind === 'count' || !seg ? '' : next.length ? `Tới: ${chordName(next, s)}` : wrap.length ? `Đầu đoạn: ${chordName(wrap, s)}` : '');
    // --- ký hiệu hợp âm ---
    const pm = music ? perf.measures[afterTime(perf.measures,t)-1] : perf.measures[0];
    const hs = duet || s.cfg.rhythmOnly ? [] : s.score.harmonies.filter((h) => h.part === s.cfg.part);
    if (hs.length && pm) {
      const at = music ? qpos(s, t) - num(pm.start) : 0;
      const cur = hs.filter((h) => h.measure < pm.index || (h.measure === pm.index && num(h.at) <= at + 1e-6)).at(-1);
      const nx = hs.find((h) => (h.measure > pm.index && h.measure <= s.cfg.to) || (h.measure === pm.index && num(h.at) > at + 1e-6));
      let when = '';
      if (nx && music) { const m2 = perf.measures.find((m) => m.t >= pm.t && m.index === nx.measure); if (m2) when = ` sau ${until(secAt(s, num(m2.start) + num(nx.at)))} phách`; }
      set(q('chord'), nx ? `${cur?.name ?? '–'} → ${nx.name}${when}` : `Hợp âm ${cur?.name ?? '–'}`);
    } else set(q('chord'), '');
    set(q('bar'), pm ? `Ô ${s.score.measures[pm.index]!.number}${pm.repeated ? ` (lần ${pm.occ})` : ''}` : '');
    set(q('bpm'), `${Math.round(scale * 100)}%`);
    // --- vạch tiến độ trong đoạn: mỗi ô chiếm một phần bằng nhau, đúng như nhìn trên bản nhạc ---
    const { from, to } = s.cfg, at = music && pm ? Math.min(0.999, Math.max(0, (t - pm.t) / pm.d)) : 0;
    const go = String(music && pm ? Math.round(((pm.index - from + at) / (to - from + 1)) * 1e4) / 1e4 : 0), track = q('track');
    if (track && track.dataset.drag === undefined && track.style.getPropertyValue('--x') !== go) { track.style.setProperty('--x', go); const i = track.querySelector('input'); if (i && pm && i.value !== String(pm.index)) i.value = String(pm.index); }
    this.paintScore(music ? t : null, seg?.kind ?? null, now, next.length ? next : wrap, s, pm?.index ?? s.cfg.from, beat.d, harmony);
  }

  private part(root: HTMLElement, n: string) {
    let e = this.parts.get(n);
    if (!e?.isConnected) { e = root.querySelector<HTMLElement>(`[data-h=${n}]`) ?? undefined; if (e) this.parts.set(n, e); else this.parts.delete(n); }
    return e ?? null;
  }
  /** Đổi chữ kèm một cú nảy nhỏ. */
  private say(e: HTMLElement | null, v: string) {
    if (!e || e.textContent === v) return;
    // Phông chữ thường đặt chấm quãng tám lệch khỏi con số, nên vẽ chấm bằng CSS; chữ gốc vẫn còn để máy đọc màn hình đọc
    if (/[\u0307\u0323]/.test(v)) e.replaceChildren(...v.split(/([♯♭𝄪𝄫]*\d[\u0307\u0323]+)/u).filter(Boolean).map((s) => { const m = /^(.*\d)([\u0307\u0323]+)$/.exec(s); if (!m) return s; const i = document.createElement('i'), d = document.createElement('s'); i.className = m[2]![0] === '\u0307' ? 'up' : 'low'; i.append(m[1]!, d); d.textContent = m[2]!; d.style.setProperty('--n', String(m[2]!.length)); return i; }));
    else e.textContent = v;
    if (this.lively && !matchMedia('(prefers-reduced-motion: reduce)').matches) e.animate([{ transform: 'translateY(5px) scale(.9)', opacity: 0.4 }, { transform: 'scale(1.06)', opacity: 1, offset: 0.6 }, { transform: 'none' }], { duration: 190, easing: 'ease-out' });
  }

  private paintScore(t: number | null, kind: string | null, now: PerfNote[], next: PerfNote[], s: Session, measure: number, beatLen: number, harmony: PerfNote[]) {
    const o = this.overlay(), L = this.layout; if (!o) return;
    let used = 0;
    const put = (cls: string, x: number, y: number, w: number, h: number) => {
      let e = this.pool[used];
      if (!e || e.parentElement !== o) { e = document.createElement('i'); this.pool[used] = e; o.append(e); }
      used++; if (e.className !== cls) e.className = cls;
      e.style.cssText = `transform:translate(${x}px,${y}px);width:${w}px;height:${h}px`;
    };
    if (L) {
      const box = (n: PerfNote) => { const src = n.src.filter((x) => t === null || x.t <= t + 1e-6).at(-1) ?? n.src[0]!; return L.notes.get(noteKey(src.note)); };
      for (const n of harmony) { const b = box(n); if (b) put('secondary', b.x - 3, b.y - 3, b.w + 6, b.h + 6); }
      for (const n of now) { const b = box(n); if (b) put('now', b.x - 3, b.y - 3, b.w + 6, b.h + 6); }
      for (const n of next) { const b = L.notes.get(noteKey(n.src[0]!.note)); if (b) put('nxt', b.x - 4, b.y - 4, b.w + 8, b.h + 8); }
      const mb = L.measures.get(measure);
      if (mb && kind) {
        const pm = t === null ? s.perf.measures[0]! : s.perf.measures[afterTime(s.perf.measures,t)-1]!;
        const x = t === null ? mb.anchors[0]![1] : xAt(mb, qpos(s, t) - num(pm.start));
        put(kind === 'count' ? 'head wait' : 'head', x, mb.y - 12, 3, mb.h + 24);
        this.follow(mb.system, t === null ? 1 : (t - pm.t) / beatLen, t, L.measures.get(measure + 1)?.system !== mb.system && t !== null && t - pm.t > pm.d / 2 && measure < s.cfg.to);
      } else if (mb && !kind && this.lastSystem < 0) this.follow(mb.system, 1, null);
    }
    for (let i = used; i < this.pool.length; i++) this.pool[i]!.className = 'off';
  }

  /** Cuộn khi đã vào khuông mới được ít nhất nửa phách, để khuông kế tiếp luôn nằm sẵn trong tầm mắt. */
  private follow(system: number, beatsIn: number, t: number | null, leaving = false) {
    const L = this.layout!, sc = this.scroller; if (!sc || this.scrollLock) return;
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' as const : 'smooth' as const;
    const up = L.systems[system + 1];
    if (leaving && up && this.lead !== system && up.y + up.h + 20 > sc.scrollTop + sc.clientHeight) {
      // Màn hình thấp không đủ chỗ cho hai khuông: kéo khuông kế tiếp lên từ nửa sau của ô cuối.
      this.lead = system; this.lastSystem = system + 1;
      sc.scrollTo({ top: Math.max(0, Math.min(up.y - 34, up.y + up.h + 20 - sc.clientHeight)), behavior });
      return;
    }
    if (!leaving) this.lead = -1;
    if (this.lead === system || system === this.lastSystem) return;
    const box = L.systems[system]!, hidden = box.y < sc.scrollTop || box.y + box.h > sc.scrollTop + sc.clientHeight;
    if (t !== null && beatsIn < 0.5 && !hidden) return;
    this.lastSystem = system;
    const cur = L.systems[system]!, nx = L.systems[system + 1];
    const pad = 34, top = cur.y - pad, bottom = (nx ?? cur).y + (nx ?? cur).h + pad;
    const view = sc.clientHeight;
    if (top >= sc.scrollTop && bottom <= sc.scrollTop + view) return;
    sc.scrollTo({ top: Math.max(0, top), behavior });
  }
}
/** Giây trong lượt → vị trí nốt đen (chỉ để vẽ) */
function qpos(s: Session, t: number) { let x = s.perf.tempo[0]!; for (const m of s.perf.tempo) if (m.t <= t + 1e-9) x = m; return x.pos + ((t - x.t) * x.qpm) / 60; }
function secAt(s: Session, p: number) { let x = s.perf.tempo[0]!; for (const m of s.perf.tempo) if (m.pos <= p + 1e-9) x = m; return x.t + ((p - x.pos) * 60) / x.qpm; }
