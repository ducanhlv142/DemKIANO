import type { Frac } from './fraction';

export type Step = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
export interface Pitch { step: Step; alter: number; octave: number }
export interface Perc { sound: 'kick' | 'snare' | 'hat' | 'openhat' | 'tom' | 'cymbal' | 'other'; name: string }

export interface ScoreNote {
  id: string;
  part: number;
  staff: number;
  voice: string;
  measure: number;
  /** Thứ tự thẻ <note> trong ô của bè, để sửa đúng chỗ trong XML */
  el: number;
  /** Vị trí tính từ đầu ô, đơn vị nốt đen */
  onset: Frac;
  dur: Frac;
  written: Pitch | null;
  sounding: Pitch | null;
  /** Cao độ vang */
  midi: number | null;
  perc: Perc | null;
  glissStart?: string; glissStop?: string;
  tieStart: boolean;
  tieStop: boolean;
  /** Đang nằm trong dấu luyến và còn nối sang nốt sau */
  legato: boolean;
  /** Hóa biểu của bè tại nốt này: số dấu thăng, âm là số dấu giáng */
  fifths: number;
}
export interface TimeSig { beats: number; beatType: number; label: string; additive: boolean }
export interface Harmony { measure: number; part: number; at: Frac; name: string }
export interface Measure {
  index: number;
  number: string;
  time: TimeSig;
  /** Độ dài danh nghĩa theo số chỉ nhịp */
  nominal: Frac;
  length: Frac;
  start: Frac;
  /** Ô lấy đà: phách tính lùi từ cuối ô */
  pickup: boolean;
  repeatStart: boolean;
  /** Tổng số lần chơi, 0 nếu không có dấu nhắc lại */
  repeatEnd: number;
  endings: number[] | null;
}
export interface TempoMark { measure: number; at: Frac; qpm: number }
export interface Part { index: number; id: string; name: string; staves: number; voices: string[][]; percussion: boolean; transpose: number }
export interface ScoreWarning { measure: number | null; text: string; severe: boolean }
export interface Score {
  title: string;
  composer: string;
  parts: Part[];
  measures: Measure[];
  notes: ScoreNote[];
  tempos: TempoMark[];
  harmonies: Harmony[];
  tempoMissing: boolean;
  warnings: ScoreWarning[];
  /** XML đã làm sạch, đưa cho OSMD vẽ */
  xml: string;
  key: string;
}
