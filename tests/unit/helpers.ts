import { readFileSync } from 'node:fs';
import { parseScore } from '../../src/importer/parseScore';
import { Session, type PracticeConfig } from '../../src/playback/session';

export const sampleXml = (n: string) => readFileSync(`src/samples/${n}.musicxml`, 'utf8');
export const sample = (n: string) => parseScore(sampleXml(n));
export const cfg = (o: Partial<PracticeConfig> = {}): PracticeConfig => ({ from: 0, to: 3, mode: 'steady', loop: false, countBars: 0, recount: true, demoOnce: false, part: 0, staff: 0, voice: '', singStaff: 0, chordPick: 'high', nameBy: 'written', countMode: 'leadin', subdivide: false, modelInPlay: false, singInPlay: false, timbre: 'sustain', ...o });
export const session = (n: string, o: Partial<PracticeConfig> = {}) => { const s = sample(n); return new Session(s, cfg({ to: s.measures.length - 1, ...o })); };
/** Ghép nhanh một bản nhạc 1 bè từ nội dung các ô. */
export const wrap = (measures: string[], attrs = '<time><beats>4</beats><beat-type>4</beat-type></time>') =>
  `<score-partwise><part-list><score-part id="P1"><part-name>A</part-name></score-part></part-list><part id="P1">${measures.map((m, i) => `<measure number="${i + 1}">${i ? '' : `<attributes><divisions>2</divisions>${attrs}</attributes>`}${m}</measure>`).join('')}</part></score-partwise>`;
export const note = (step: string, oct: number, dur: number, extra = '') => `<note><pitch><step>${step}</step><octave>${oct}</octave></pitch><duration>${dur}</duration>${extra}</note>`;
