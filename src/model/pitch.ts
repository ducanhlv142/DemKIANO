import type { Pitch, Step } from './types';

export const STEPS: Step[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SEMI: Record<Step, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export type Syllable = 'do' | 're' | 'mi' | 'fa' | 'sol' | 'la' | 'si';
/** Đô cố định */
export const SYLLABLE: Record<Step, Syllable> = { C: 'do', D: 're', E: 'mi', F: 'fa', G: 'sol', A: 'la', B: 'si' };
export const VN_NAME: Record<Step, string> = { C: 'Đô', D: 'Rê', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };

export const midiOf = (p: Pitch) => (p.octave + 1) * 12 + SEMI[p.step] + p.alter;
export const freqOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export function transposePitch(p: Pitch, diatonic: number, chromatic: number): Pitch {
  const i = STEPS.indexOf(p.step) + p.octave * 7 + diatonic;
  const octave = Math.floor(i / 7);
  const step = STEPS[i - octave * 7]!;
  const natural = midiOf({ step, alter: 0, octave });
  return { step, octave, alter: midiOf(p) + chromatic - natural };
}
export function accidental(alter: number): string {
  return alter === 0 ? '' : alter === 1 ? '♯' : alter === -1 ? '♭' : alter === 2 ? '𝄪' : alter === -2 ? '𝄫' : alter > 0 ? '♯'.repeat(alter) : '♭'.repeat(-alter);
}
/** Bậc và số nửa cung từ Đô tới chủ âm. La, Si giáng, Si lấy ở dưới, như cách ghi quen của nhạc số. */
export function tonicShift(fifths: number): { diatonic: number; chromatic: number } {
  const up = ((fifths * 4) % 7 + 7) % 7, c = SEMI[STEPS[up]!] + Math.floor((fifths + 1) / 7);
  return c >= 9 ? { diatonic: up - 7, chromatic: c - 12 } : { diatonic: up, chromatic: c };
}
/** Cao độ tính theo giọng của bài: chủ âm trưởng thành Đô, giọng thứ thì chủ âm thành La. */
export function inKey(p: Pitch, fifths: number): Pitch { const t = tonicShift(fifths); return transposePitch(p, -t.diatonic, -t.chromatic); }
/** Đô, Rê, Mi viết bằng số 1, 2, 3; chấm trên là cao hơn một quãng tám, chấm dưới là thấp hơn. */
export const numberName = (p: Pitch) => `${accidental(p.alter)}${STEPS.indexOf(p.step) + 1}${(p.octave > 4 ? '\u0307' : '\u0323').repeat(Math.abs(p.octave - 4))}`;
export const vnName = (p: Pitch, withOctave = true) => `${VN_NAME[p.step]}${accidental(p.alter)}${withOctave ? p.octave : ''}`;
