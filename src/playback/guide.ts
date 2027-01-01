import type { Beat, PerfNote } from './performance';

/** First item strictly after t. All playback lists are ordered by onset. */
export function afterTime(list: readonly { t: number }[], t: number) {
  let a = 0,
    b = list.length;
  while (a < b) {
    const mid = (a + b) >>> 1;
    if (list[mid]!.t <= t + 1e-7) a = mid + 1;
    else b = mid;
  }
  return a;
}

/** Keep the HUD stable within a beat, but do not round an eighth or triplet up to one beat. */
export function beatsLeft(beats: Beat[], i: number, from: number, end: number) {
  const last = Math.max(i, afterTime(beats, end - 1e-6) - 1);
  const a = beats[i]!,
    b = beats[last]!;
  const start = Math.max(from, a.t);
  const value =
    last === i
      ? (end - start) / (a.full ?? a.d)
      : (a.t + a.d - start) / (a.full ?? a.d) + last - i - 1 + (end - b.t) / (b.full ?? b.d);
  return showBeats(value);
}
export function showBeats(v: number) {
  const n = Math.floor(v);
  for (const [f, label] of [
    [0.25, '¼'],
    [1 / 3, '⅓'],
    [0.5, '½'],
    [2 / 3, '⅔'],
    [0.75, '¾'],
  ] as const)
    if (Math.abs(v - n - f) < 1e-5) return (n ? n + ' ' : '') + label;
  return Number(v.toFixed(2)).toLocaleString('vi');
}
export function currentLine(notes: PerfNote[], t: number) {
  const i = afterTime(notes, t);
  const n = notes[i - 1];
  return { now: n && n.t + n.d > t + 1e-7 ? [n] : [], next: notes.slice(i, i + 1) };
}
