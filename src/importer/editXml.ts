import { accidental, midiOf, STEPS, VN_NAME } from '../model/pitch';
import type { Step } from '../model/types';
import { parseXml } from './loadFile';

const kids = (e: Element, n?: string) => [...e.children].filter((c) => !n || c.localName === n);
const kid = (e: Element, n: string) => kids(e, n)[0];
const txt = (e: Element, n: string) => kid(e, n)?.textContent?.trim() ?? '';
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** Số đơn vị trên một nốt đen sau khi chuẩn hóa: chia được cho chùm ba và móc tư. */
const BASE = 24;
export const LENGTHS: { q: number; type: string; name: string }[] = [
  { q: 4, type: 'whole', name: 'tròn' }, { q: 2, type: 'half', name: 'trắng' }, { q: 1, type: 'quarter', name: 'đen' }, { q: 0.5, type: 'eighth', name: 'móc đơn' }, { q: 0.25, type: '16th', name: 'móc kép' }, { q: 0.125, type: '32nd', name: 'móc ba' },
];
export interface NoteInfo { el: number; label: string; length: string; rest: boolean; chord: boolean; staff: number; voice: string; type: string; dots: number; triplet: boolean; pitched: boolean; whole: boolean }

export interface LineItem { el: number; at: number; d: number; q: number; dots: number; triplet: boolean; rest: boolean; x: number | null; beam: string }
export interface Line { staff: number; voice: string; items: LineItem[] }

/** Sửa bản nhận dạng ngay trên MusicXML. Mọi thao tác trả về XML mới; không đổi bản cũ. */
export class XmlEditor {
  private readonly doc: Document;
  constructor(xml: string, normalize = false) {
    this.doc = parseXml(xml, 'bản nhạc');
    if (normalize) this.normalize();
  }
  toString() { return new XMLSerializer().serializeToString(this.doc); }
  private parts() { return kids(this.doc.documentElement, 'part'); }
  private measure(part: number, m: number) { return kids(this.parts()[part]!, 'measure')[m]!; }
  private note(part: number, m: number, el: number) { return kids(this.measure(part, m), 'note')[el]!; }
  private make(name: string, text?: string | number) { const e = this.doc.createElement(name); if (text !== undefined) e.textContent = String(text); return e; }

  /** Đưa <divisions> về bội của 24 để chèn được mọi trường độ thông dụng. */
  private normalize() {
    for (const p of this.parts()) {
      let k = 1;
      for (const m of kids(p, 'measure')) for (const e of kids(m)) {
        if (e.localName === 'attributes') { const d = kid(e, 'divisions'); if (d) { const v = Number(d.textContent); if (Number.isInteger(v) && v > 0) { const L = (v * BASE) / gcd(v, BASE); k = L / v; d.textContent = String(L); } else k = 1; } }
        for (const c of [kid(e, 'duration'), kid(e, 'offset')]) if (c) c.textContent = String(Number(c.textContent) * k);
      }
    }
  }
  private divisions(part: number, m: number) {
    let d = BASE;
    kids(this.parts()[part]!, 'measure').slice(0, m + 1).forEach((x) => kids(x, 'attributes').forEach((a) => { const v = kid(a, 'divisions'); if (v) d = Number(v.textContent); }));
    return d;
  }
  private measureUnits(part: number, m: number) {
    let q = 4;
    kids(this.parts()[part]!, 'measure').slice(0, m + 1).forEach((x) => kids(x, 'attributes').forEach((a) => { const t = kid(a, 'time'); if (t && Number(txt(t, 'beats')) && Number(txt(t, 'beat-type'))) q = (Number(txt(t, 'beats')) * 4) / Number(txt(t, 'beat-type')); }));
    return q * this.divisions(part, m);
  }

  list(part: number, m: number): NoteInfo[] {
    return kids(this.measure(part, m), 'note').map((n, el) => {
      const p = kid(n, 'pitch'), rest = !!kid(n, 'rest'), type = txt(n, 'type'), dots = kids(n, 'dot').length, triplet = !!kid(n, 'time-modification');
      const whole = kid(n, 'rest')?.getAttribute('measure') === 'yes' || (rest && !type);
      const len = LENGTHS.find((l) => l.type === type)?.name ?? (whole ? 'trọn ô' : type || '?');
      return { el, rest, whole, type, dots, triplet, pitched: !!p, chord: !!kid(n, 'chord'), staff: Number(txt(n, 'staff')) || 1, voice: txt(n, 'voice') || '1',
        label: rest ? 'Lặng' : p ? `${VN_NAME[txt(p, 'step') as Step]}${accidental(Number(txt(p, 'alter') || 0))}${txt(p, 'octave')}` : 'Gõ', length: `${len}${dots ? ' chấm' : ''}${triplet ? ' chùm 3' : ''}` };
    });
  }
  /** Số nốt đen của một ô theo số chỉ nhịp đang có. */
  nominal(part: number, m: number) { return this.measureUnits(part, m) / this.divisions(part, m); }
  get size() { return { parts: this.parts().length, measures: kids(this.parts()[0]!, 'measure').length }; }
  hasTime(m: number) { return kids(this.parts()[0]!, 'measure').slice(0, m + 1).some((x) => kids(x, 'attributes').some((a) => kids(a, 'time').some((t) => Number(txt(t, 'beats')) > 0))); }
  implicit(m: number) { return this.measure(0, m).getAttribute('implicit') === 'yes'; }
  /** Ô nằm sát dấu nhắc lại thì được phép thiếu phách. */
  atRepeat(m: number) { const ms = kids(this.parts()[0]!, 'measure'), has = (x: Element | undefined, d: string) => !!x && kids(x, 'barline').some((b) => kid(b, 'repeat')?.getAttribute('direction') === d); return has(ms[m], 'backward') || has(ms[m + 1], 'forward') || has(ms[m], 'forward'); }
  /** Từng dòng nốt (khuông và bè) của ô, tính theo nốt đen. */
  lines(part: number, m: number): Line[] {
    const div = this.divisions(part, m), out = new Map<string, Line>(); let pos = 0;
    let el = -1;
    for (const e of kids(this.measure(part, m))) {
      const d = Number(txt(e, 'duration') || 0) / div;
      if (e.localName === 'backup') { pos -= d; continue; } if (e.localName === 'forward') { pos += d; continue; }
      if (e.localName !== 'note') continue;
      el++; if (kid(e, 'chord') || kid(e, 'grace')) continue;
      const staff = Number(txt(e, 'staff')) || 1, voice = txt(e, 'voice') || '1', k = `${staff}|${voice}`, q = LENGTHS.find((l) => l.type === txt(e, 'type'))?.q ?? 0;
      let line = out.get(k); if (!line) out.set(k, (line = { staff, voice, items: [] }));
      line.items.push({ el, at: pos, d, q, dots: kids(e, 'dot').length, triplet: !!kid(e, 'time-modification'), rest: !!kid(e, 'rest'), x: e.hasAttribute('default-x') ? Number(e.getAttribute('default-x')) : null, beam: txt(e, 'beam') });
      pos += d;
    }
    return [...out.values()];
  }
  /** Chép nguyên một ô ở mọi bè, để hoàn tác riêng ô đó. */
  copyMeasure(m: number): string[] { const s = new XMLSerializer(); return this.parts().map((_, pi) => s.serializeToString(this.measure(pi, m))); }
  restoreMeasure(m: number, old: string[]) { old.forEach((x, pi) => { const cur = this.measure(pi, m), n = this.doc.importNode(parseXml(x, 'ô nhạc').documentElement, true); n.setAttribute('number', cur.getAttribute('number') ?? String(m + 1)); cur.replaceWith(n); }); }
  /** Khuông nào ghi chưa đủ phách trong ô (khuông khác đã đủ thì trình đọc không báo). */
  gaps(m: number): string[] {
    const out: string[] = [];
    this.parts().forEach((_, pi) => {
      const me = this.measure(pi, m); if (!me || me.getAttribute('implicit') === 'yes') return;
      const ends = new Map<number, number>(); let pos = 0, max = 0;
      for (const e of kids(me)) {
        const d = Number(txt(e, 'duration') || 0);
        if (e.localName === 'backup') pos -= d; else if (e.localName === 'forward') pos += d;
        else if (e.localName === 'note' && !kid(e, 'chord') && !kid(e, 'grace')) { pos += d; const s = Number(txt(e, 'staff')) || 1; ends.set(s, Math.max(ends.get(s) ?? 0, pos)); }
        max = Math.max(max, pos);
      }
      if (ends.size < 2) return;
      // Khuông dài hơn số chỉ nhịp là khuông thừa, không phải khuông kia thiếu
      const full = this.hasTime(m) ? this.measureUnits(pi, m) : max, say = (x: number) => (x / this.divisions(pi, m)).toLocaleString('vi', { maximumFractionDigits: 2 }), same = new Set(ends.values()).size === 1;
      for (const [s, e] of [...ends].sort((a, b) => a[0] - b[0])) if (e > full && !same) out.push(`Khuông ${s} thừa ${say(e - full)} nốt đen so với số chỉ nhịp.`); else if (e < Math.min(max, full)) out.push(`Khuông ${s} thiếu ${say(Math.min(max, full) - e)} nốt đen so với khuông kia.`);
    });
    return out;
  }
  private unmark(n: Element) {
    kids(n, 'tie').forEach((t) => t.remove());
    kids(n, 'accidental').forEach((t) => t.remove());
    kids(n, 'notations').forEach((x) => { kids(x, 'tied').forEach((t) => t.remove()); if (!x.children.length) x.remove(); });
  }
  private setPitch(n: Element, step: Step, alter: number, octave: number) {
    const p = this.make('pitch'); p.append(this.make('step', step)); if (alter) p.append(this.make('alter', alter)); p.append(this.make('octave', octave));
    const old = kid(n, 'pitch') ?? kid(n, 'rest') ?? kid(n, 'unpitched'); if (old) old.replaceWith(p); else n.prepend(p);
    this.unmark(n);
  }
  /** Dịch theo bậc trên khuông, lấy dấu hóa của hóa biểu. */
  shift(part: number, m: number, el: number, steps: number) {
    const n = this.note(part, m, el), p = kid(n, 'pitch'); if (!p) return;
    const i = STEPS.indexOf(txt(p, 'step') as Step) + Number(txt(p, 'octave')) * 7 + steps;
    if (i < 0 || i > 69) return;
    const step = STEPS[((i % 7) + 7) % 7]!; this.setPitch(n, step, this.keyAlter(part, m, step), Math.floor(i / 7));
  }
  private keyAlter(part: number, m: number, step: Step) {
    let f = 0; kids(this.parts()[part]!, 'measure').slice(0, m + 1).forEach((x) => kids(x, 'attributes').forEach((a) => { const k = kid(a, 'key'); if (k && txt(k, 'fifths')) f = Number(txt(k, 'fifths')); }));
    const order = 'FCGDAEB'; return f > 0 ? (order.slice(0, f).includes(step) ? 1 : 0) : f < 0 ? (order.slice(7 + f).includes(step) ? -1 : 0) : 0;
  }
  alter(part: number, m: number, el: number, alter: -1 | 0 | 1) {
    const n = this.note(part, m, el), p = kid(n, 'pitch'); if (!p) return;
    this.setPitch(n, txt(p, 'step') as Step, alter, Number(txt(p, 'octave')));
    const a = this.make('accidental', alter === 1 ? 'sharp' : alter === -1 ? 'flat' : 'natural'), before = kids(n).find((c) => ['time-modification', 'stem', 'notehead', 'notehead-text', 'staff', 'beam', 'notations', 'lyric'].includes(c.localName)); if (before) before.before(a); else n.append(a);
  }
  /** Các nốt cùng một chùm hợp âm với nốt `el`. */
  private group(part: number, m: number, el: number) {
    const ns = kids(this.measure(part, m), 'note'); let a = el; while (a > 0 && kid(ns[a]!, 'chord')) a--;
    let b = a + 1; while (b < ns.length && kid(ns[b]!, 'chord')) b++;
    return ns.slice(a, b);
  }
  /** Bù lệnh <backup> gần nhất phía sau để các bè khác không bị xê dịch. */
  private shiftAfter(last: Element, delta: number) {
    if (!delta) return;
    for (let e = last.nextElementSibling; e; e = e.nextElementSibling) if (e.localName === 'backup') { const d = kid(e, 'duration')!; const v = Number(d.textContent) + delta; if (v > 0) d.textContent = String(v); else e.remove(); return; }
  }
  setLength(part: number, m: number, el: number, q: number, dots: number, triplet: boolean) {
    const g = this.group(part, m, el), len = LENGTHS.find((l) => l.q === q); if (!len) return;
    const units = Math.round(this.divisions(part, m) * q * (dots ? 1.5 : 1) * (triplet ? 2 / 3 : 1)), old = Number(txt(g[0]!, 'duration') || 0);
    for (const n of g) {
      kid(n, 'rest')?.removeAttribute('measure');
      kids(n).filter((c) => ['type', 'dot', 'time-modification', 'beam'].includes(c.localName)).forEach((c) => c.remove());
      kids(n, 'notations').forEach((x) => { kids(x, 'tuplet').forEach((t) => t.remove()); if (!x.children.length) x.remove(); });
      const d = kid(n, 'duration')!; d.textContent = String(units);
      const put: Element[] = [this.make('type', len.type)]; if (dots) put.push(this.make('dot'));
      const acc = kid(n, 'accidental'); if (acc) { acc.remove(); put.push(acc); }
      if (triplet) { const t = this.make('time-modification'); t.append(this.make('actual-notes', 3), this.make('normal-notes', 2)); put.push(t); }
      const before = kids(n).find((c) => ['stem', 'notehead', 'notehead-text', 'staff', 'notations', 'lyric'].includes(c.localName));
      if (before) before.before(...put); else n.append(...put);
    }
    kids(this.measure(part, m), 'note').forEach((n) => kids(n, 'beam').forEach((b) => b.remove()));
    this.shiftAfter(g.at(-1)!, units - old);
  }
  remove(part: number, m: number, el: number) {
    const n = this.note(part, m, el), g = this.group(part, m, el);
    if (g.length > 1) { if (n === g[0]) kid(g[1]!, 'chord')?.remove(); n.remove(); return; }
    const prev = n.previousElementSibling, d = Number(txt(n, 'duration') || 0); this.shiftAfter(n, -d); n.remove();
    if (!kids(this.measure(part, m), 'note').length) this.fillRest(part, m, prev);
  }
  private fillRest(part: number, m: number, after: Element | null) {
    const me = this.measure(part, m); kids(me).filter((e) => e.localName === 'backup' || e.localName === 'forward').forEach((e) => e.remove());
    const n = this.make('note'), r = this.make('rest'); r.setAttribute('measure', 'yes'); n.append(r, this.make('duration', this.measureUnits(part, m)), this.make('voice', 1));
    if (after?.isConnected && after.parentElement === me) after.after(n); else { const bl = kids(me).find((e) => e.localName === 'barline' && e.getAttribute('location') !== 'left'); if (bl) bl.before(n); else me.append(n); }
  }
  /** Lặng thành nốt (Đô giữa khuông để người dùng chỉnh tiếp), nốt thành lặng. */
  toggleRest(part: number, m: number, el: number) {
    const g = this.group(part, m, el), n = g[0]!;
    if (kid(n, 'rest')) { const all = kids(this.measure(part, m), 'note'), near = [...all.slice(0, el).reverse(), ...all.slice(el)].map((x) => kid(x, 'pitch')).find(Boolean); const whole = kid(n, 'rest')!.getAttribute('measure') === 'yes' || !txt(n, 'type'); this.setPitch(n, (near ? txt(near, 'step') : 'B') as Step, near ? Number(txt(near, 'alter') || 0) : 0, near ? Number(txt(near, 'octave')) : 4); if (whole) this.setLength(part, m, el, 1, 0, false); return; }
    g.slice(1).forEach((x) => x.remove());
    const old = kid(n, 'pitch') ?? kid(n, 'unpitched'); this.unmark(n); old?.replaceWith(this.make('rest'));
    kids(n).filter((c) => ['stem', 'notehead', 'beam'].includes(c.localName)).forEach((c) => c.remove());
  }
  /** Thêm một nốt giống nốt đang chọn ngay sau nó. Trả về vị trí nốt mới. */
  insertAfter(part: number, m: number, el: number): number {
    const g = this.group(part, m, el), last = g.at(-1)!, n = g[0]!.cloneNode(true) as Element;
    this.unmark(n); kids(n, 'notations').forEach((x) => x.remove()); kids(n, 'beam').forEach((x) => x.remove()); kids(n, 'lyric').forEach((x) => x.remove());
    if (kid(n, 'rest')?.getAttribute('measure') === 'yes') { kid(n, 'rest')!.removeAttribute('measure'); }
    last.after(n); this.shiftAfter(n, Number(txt(n, 'duration')));
    return kids(this.measure(part, m), 'note').indexOf(n);
  }
  /** Thêm nốt vào hợp âm, cao hơn hai bậc. */
  addChord(part: number, m: number, el: number): number {
    const g = this.group(part, m, el), last = g.at(-1)!; if (!kid(last, 'pitch')) return el;
    const n = last.cloneNode(true) as Element; this.unmark(n); kids(n, 'notations').forEach((x) => x.remove());
    if (!kid(n, 'chord')) n.prepend(this.make('chord')); last.after(n);
    const i = kids(this.measure(part, m), 'note').indexOf(n); this.shift(part, m, i, 2); return i;
  }
  /** Chèn một ô nghỉ sau ô m ở mọi bè (khi máy bỏ sót ô). */
  insertMeasure(m: number) {
    this.parts().forEach((p, pi) => {
      const cur = this.measure(pi, m), n = this.make('measure'); n.setAttribute('number', '0');
      cur.after(n);
      const staves = Math.max(1, ...kids(p, 'measure').flatMap((x) => kids(x, 'attributes')).map((a) => Number(txt(a, 'staves') || 1))), u = this.measureUnits(pi, m);
      for (let s = 1; s <= staves; s++) { const e = this.make('note'), r = this.make('rest'); r.setAttribute('measure', 'yes'); e.append(r, this.make('duration', u), this.make('voice', (s - 1) * 4 + 1)); if (staves > 1) e.append(this.make('staff', s)); n.append(e); if (s < staves) { const b = this.make('backup'); b.append(this.make('duration', u)); n.append(b); } }
      // Vạch kết hoặc dấu nhắc lại ở cuối phải theo sang ô mới
      kids(cur, 'barline').filter((b) => b.getAttribute('location') !== 'left').forEach((b) => n.append(b));
    });
    this.renumber();
  }
  deleteMeasure(m: number) {
    if (kids(this.parts()[0]!, 'measure').length < 2) return;
    this.parts().forEach((p, pi) => {
      const cur = this.measure(pi, m), nx = kids(p, 'measure')[m + 1];
      // Khóa, hóa biểu, số chỉ nhịp ghi ở ô bị xóa phải chuyển sang ô sau
      if (nx) { const own = kids(nx, 'attributes')[0]; for (const a of kids(cur, 'attributes').reverse()) { if (!own) nx.prepend(a); else for (const c of kids(a).reverse()) if (!kids(own, c.localName).length) own.prepend(c); } for (const d of kids(cur, 'direction').reverse()) if (kid(d, 'sound')?.hasAttribute('tempo')) { const at = kids(nx, 'attributes').at(-1); if (at) at.after(d); else nx.prepend(d); } }
      cur.remove();
    });
    this.sortAttributes(); this.renumber();
  }
  private sortAttributes() { const O = ['divisions', 'key', 'time', 'staves', 'part-symbol', 'instruments', 'clef', 'staff-details', 'transpose']; for (const p of this.parts()) for (const m of kids(p, 'measure')) for (const a of kids(m, 'attributes')) kids(a).sort((x, y) => O.indexOf(x.localName) - O.indexOf(y.localName)).forEach((c) => a.append(c)); }
  private renumber() {
    for (const p of this.parts()) { const ms = kids(p, 'measure'); let n = ms[0]?.getAttribute('implicit') === 'yes' ? 0 : 1; ms.forEach((m, i) => { m.setAttribute('number', i && m.getAttribute('implicit') === 'yes' ? `X${i}` : String(n++)); }); }
  }
  /** Đổi số chỉ nhịp từ ô m cho mọi bè. */
  setTime(m: number, beats: number, type: number) {
    this.parts().forEach((_, pi) => {
      const me = this.measure(pi, m); let a = kid(me, 'attributes'); if (!a) { a = this.make('attributes'); me.prepend(a); }
      kids(a, 'time').forEach((t) => t.remove()); const t = this.make('time'); t.append(this.make('beats', beats), this.make('beat-type', type)); a.append(t);
      for (let i = m; i < kids(this.parts()[pi]!, 'measure').length; i++) { const x = this.measure(pi, i); if (i > m && kids(x, 'attributes').some((q) => kid(q, 'time'))) break; kids(x, 'note').filter((n) => kid(n, 'rest')?.getAttribute('measure') === 'yes').forEach((n) => { kid(n, 'duration')!.textContent = String(this.measureUnits(pi, i)); }); kids(x, 'backup').filter((b) => kid(b.previousElementSibling ?? b, 'rest')?.getAttribute('measure') === 'yes').forEach((b) => { kid(b, 'duration')!.textContent = String(this.measureUnits(pi, i)); }); }
    });
    this.sortAttributes();
  }
  /** Chuyển cả một khuông lên hoặc xuống quãng tám (khi máy bỏ sót số 8 dưới khóa). */
  octave(part: number, staff: number, dir: 1 | -1) {
    for (const m of kids(this.parts()[part]!, 'measure')) {
      for (const n of kids(m, 'note')) { const p = kid(n, 'pitch'); if (p && (Number(txt(n, 'staff')) || 1) === staff) { const o = kid(p, 'octave')!; o.textContent = String(Number(o.textContent) + dir); } }
      for (const a of kids(m, 'attributes')) for (const c of kids(a, 'clef')) if ((Number(c.getAttribute('number')) || 1) === staff && 'GFC'.includes(txt(c, 'sign') || 'x')) { const old = kid(c, 'clef-octave-change'), v = Number(old?.textContent ?? 0) + dir; old?.remove(); if (v) { const e = this.make('clef-octave-change', v); const l = kid(c, 'line'); if (l) l.after(e); else c.append(e); } }
    }
  }
  setTitle(t: string) { const r = this.doc.documentElement; let w = kid(r, 'work'); if (!w) { w = this.make('work'); r.prepend(w); } kids(w, 'work-title').forEach((x) => x.remove()); w.append(this.make('work-title', t)); kid(r, 'movement-title')?.remove(); }
  midi(part: number, m: number, el: number): number | null { const p = kid(this.note(part, m, el), 'pitch'); return p ? midiOf({ step: txt(p, 'step') as Step, alter: Number(txt(p, 'alter') || 0), octave: Number(txt(p, 'octave')) }) : null; }
}
