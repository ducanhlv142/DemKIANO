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
export const vnName = (p: Pitch, withOctave = true) => `${VN_NAME[p.step]}${accidental(p.alter)}${withOctave ? p.octave : ''}`;
