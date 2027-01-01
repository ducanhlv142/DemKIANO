import type { Performance, PerfNote } from './performance';
import { midiOf, vnName } from '../model/pitch';
import type { Step } from '../model/types';

/** Ví dụ Đô ngũ cung, không suy cách lên dây từ hóa biểu. */
export function demoStrings(count: number) {
  return Array.from({ length: count }, (_, i) => 48 + 12 * Math.floor(i / 5) + [0, 2, 4, 7, 9][i % 5]!);
}
export function parseStrings(text: string): number[] | null {
  const keys = text.trim().split(/[\s,]+/);
  if (keys.length < 2 || keys.length > 48) return null;
  const strings: number[] = [];
  for (const key of keys) {
    const m = /^([A-G])([#b♯♭]?)([0-9])$/i.exec(key);
    if (!m) return null;
    const midi = midiOf({
      step: m[1]!.toUpperCase() as Step,
      alter: m[2] ? (/[#♯]/.test(m[2]) ? 1 : -1) : 0,
      octave: Number(m[3]),
    });
    if (midi <= (strings.at(-1) ?? -1) || midi > 127) return null;
    strings.push(midi);
  }
  return strings;
}
export const stringNames = (strings: number[]) =>
  strings
    .map((m) => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][m % 12]! + (Math.floor(m / 12) - 1))
    .join(' ');

export interface Sweep {
  start: PerfNote;
  end: PerfNote;
  between: number[];
  up: boolean;
}
export function sweeps(perf: Performance, strings: number[] | undefined, applies: (n: PerfNote) => boolean) {
  const result: Sweep[] = [];
  const open = new Map<string, PerfNote>();
  const warnings = new Set<string>();
  const missing = new Set<string>();
  for (const n of perf.notes) {
    if (n.midi === null || !applies(n)) continue;
    if (strings && !strings.includes(n.midi)) missing.add(vnName(n.sounding!));
    const line = JSON.stringify([n.part, n.staff, n.voice]);
    const ref = n.src[0]!.note;
    const previous = open.get(line);
    open.delete(line);
    // Không lướt xuyên nốt khác, dấu lặng, lần lặp hay đoạn tập bị cắt.
    const stop = ref.glissStop;
    if (stop || previous) {
      if (!strings) warnings.add('Chọn dây đàn tranh để nghe ngón Á. Hiện chỉ phát các nốt ghi trong bài.');
      else if (
        !previous ||
        !stop ||
        previous.src.at(-1)!.note.glissStart !== stop ||
        Math.abs(previous.t + previous.d - n.t) > 1e-6 ||
        previous.src.at(-1)!.note.measure > ref.measure ||
        !strings.includes(previous.midi!) ||
        !strings.includes(n.midi) ||
        n.midi === previous.midi
      )
        warnings.add('Có ngón Á thiếu đầu, đích hoặc dây phù hợp. Giữ nguyên nốt viết.');
      else {
        const a = strings.indexOf(previous.midi!),
          b = strings.indexOf(n.midi);
        const mid = strings.slice(Math.min(a, b) + 1, Math.max(a, b));
        result.push({ start: previous, end: n, between: a < b ? mid : mid.reverse(), up: a < b });
      }
    }
    if (n.src.at(-1)!.note.glissStart) open.set(line, n);
  }
  if (open.size) warnings.add('Thiếu đích của ngón Á trong đoạn tập. Giữ nguyên nốt viết.');
  if (missing.size)
    warnings.add(
      'Không có dây buông cho ' +
        [...missing].slice(0, 6).join(', ') +
        (missing.size > 6 ? '…' : '') +
        '. Kiểm tra cách lên dây hoặc kỹ thuật nhấn.',
    );
  perf.notices.push(...warnings);
  return result;
}
