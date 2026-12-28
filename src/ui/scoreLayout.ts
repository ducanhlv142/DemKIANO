import { OpenSheetMusicDisplay, type GraphicalMeasure } from 'opensheetmusicdisplay';
import type { Score, ScoreNote } from '../model/types';
import { num } from '../model/fraction';

export interface Box { x: number; y: number; w: number; h: number }
export interface MeasureBox extends Box { index: number; system: number; /** (vị trí trong ô, x) */ anchors: [number, number][] }
export interface Layout { measures: Map<number, MeasureBox>; systems: Box[]; notes: Map<string, Box>; width: number; height: number }

/** Khóa nối nốt trong mô hình với nốt OSMD vẽ ra: bè, khuông, ô, thời điểm, cao độ viết. */
export const noteKey = (n: ScoreNote) =>
  `${n.part}|${n.staff}|${n.measure}|${Math.round(num(n.onset) * 960)}|${n.written ? n.written.octave * 7 + 'CDEFGAB'.indexOf(n.written.step) : 'x'}`;

/** Khuông nhạc đo bề rộng chữ lúc vẽ, nên phông phải về trước. Mạng chậm thì vẽ luôn bằng phông dự phòng. */
export const scoreFont = () => Promise.race([document.fonts.load('400 16px Lora', 'aệ').catch(() => null), new Promise((r) => setTimeout(r, 1500))]);

export function createOsmd(el: HTMLElement): OpenSheetMusicDisplay {
  const o = new OpenSheetMusicDisplay(el, {
    autoResize: false, backend: 'svg', drawTitle: false, drawSubtitle: false, drawComposer: false, drawLyricist: false, drawCredits: false,
    drawPartNames: false, drawPartAbbreviations: false, drawMeasureNumbers: true, drawMeasureNumbersOnlyAtSystemStart: false, disableCursor: true, autoBeam: true,
    // Gộp ô nghỉ sẽ làm mất ánh xạ ô nhạc → vị trí vẽ và làm người tập khó đếm.
    autoGenerateMultipleRestMeasuresFromRestMeasures: false,
  });
  Object.assign(o.EngravingRules, { DefaultFontFamily: 'Lora, Georgia, "Times New Roman", serif', PageTopMargin: 1.5, PageBottomMargin: 2, PageLeftMargin: 3, PageRightMargin: 3 });
  return o;
}

export function readLayout(osmd: OpenSheetMusicDisplay, score: Score, container: HTMLElement): Layout {
  const U = 10 * osmd.zoom;
  const measures = new Map<number, MeasureBox>(), notes = new Map<string, Box>(), systems: Box[] = [];
  const sysIds = new Map<unknown, number>();
  const insts = osmd.Sheet.Instruments;
  const list = osmd.GraphicSheet.MeasureList as (GraphicalMeasure | undefined)[][];
  for (const row of list) for (const gm of row) {
    if (!gm?.ParentStaffLine) continue;
    const idx = gm.parentSourceMeasure.measureListIndex;
    const p = gm.PositionAndShape.AbsolutePosition;
    const x = p.x * U, y = p.y * U, w = gm.PositionAndShape.Size.width * U, h = 4 * U;
    const sys = gm.ParentMusicSystem;
    if (!sysIds.has(sys)) { sysIds.set(sys, systems.length); systems.push({ x, y, w, h }); }
    const si = sysIds.get(sys)!, s = systems[si]!;
    const grow = (b: Box) => { const r = Math.max(b.x + b.w, x + w), t = Math.max(b.y + b.h, y + h); b.x = Math.min(b.x, x); b.y = Math.min(b.y, y); b.w = r - b.x; b.h = t - b.y; };
    grow(s);
    let mb = measures.get(idx);
    if (!mb) measures.set(idx, (mb = { index: idx, system: si, x, y, w, h, anchors: [] })); else grow(mb);
    const part = insts.indexOf(gm.ParentStaff.ParentInstrument);
    const staff = gm.ParentStaff.ParentInstrument.Staves.indexOf(gm.ParentStaff) + 1;
    for (const se of gm.staffEntries) for (const ve of se.graphicalVoiceEntries) for (const gn of ve.notes) {
      const src = gn.sourceNote;
      if (src.IsGraceNote) continue;
      const at = ve.parentVoiceEntry.Timestamp.RealValue * 4;
      const a = gn.PositionAndShape.AbsolutePosition;
      const nx = a.x * U, ny = a.y * U;
      if (!mb.anchors.some((q) => Math.abs(q[0] - at) < 1e-6)) mb.anchors.push([at, src.isRest() && src.Length.RealValue >= gm.parentSourceMeasure.Duration.RealValue - 1e-6 ? x + (gm.beginInstructionsWidth + 1) * U : nx]);
      if (src.isRest()) continue;
      const dia = src.Pitch ? (src.Pitch.Octave + 3) * 7 + [0, 2, 4, 5, 7, 9, 11].indexOf(src.Pitch.FundamentalNote) : 'x';
      const key = `${part}|${staff}|${idx}|${Math.round(at * 960)}|${score.parts[part]?.percussion ? 'x' : dia}`;
      const old = notes.get(key), top = ny - 0.8 * U;
      // Bộ gõ: nhiều tiếng cùng lúc dùng chung một khung
      const y0 = old ? Math.min(old.y, top) : top, y1 = Math.max(old ? old.y + old.h : 0, top + 1.6 * U);
      notes.set(key, { x: nx - 0.9 * U, y: y0, w: 1.8 * U, h: y1 - y0 });
    }
  }
  for (const m of measures.values()) {
    m.anchors.sort((a, b) => a[0] - b[0]);
    // Các bè cùng thời điểm phải tiến đều theo x
    m.anchors = m.anchors.filter((a, i) => i === 0 || a[1] > m.anchors[i - 1]![1]);
    if (!m.anchors.length || m.anchors[0]![0] > 0) m.anchors.unshift([0, m.x + 6]);
    m.anchors.push([num(score.measures[m.index]!.length), m.x + m.w - 4]);
  }
  const svg = container.querySelector('svg');
  return { measures, notes, systems, width: svg?.clientWidth ?? container.clientWidth, height: svg?.clientHeight ?? container.clientHeight };
}
export function xAt(m: MeasureBox, at: number): number {
  const a = m.anchors;
  for (let i = 1; i < a.length; i++) if (at <= a[i]![0]) { const [t0, x0] = a[i - 1]!, [t1, x1] = a[i]!; return t1 > t0 ? x0 + ((x1 - x0) * Math.max(0, at - t0)) / (t1 - t0) : x1; }
  return a.at(-1)![1];
}
