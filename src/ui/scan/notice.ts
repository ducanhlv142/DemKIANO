import type { Score } from '../../model/types';
import type { ReviewInput } from './Review';

/** Báo nhẹ sau khi máy đọc ảnh: ô nào nên xem lại, chỗ nào bị sót. Không chặn việc tập. */
export function scanNotice(x: ReviewInput, score: Score): { doubts: number[]; guessed: number[]; missing: string[]; time: string | null } {
  const doubts = score.measures.map((m) => m.index).filter((i) => x.map[i]?.doubt || score.warnings.some((w) => w.severe && w.measure === i));
  return { doubts, guessed: score.measures.map((m) => m.index).filter((i) => x.guess?.[i]), time: x.time ?? null, missing: missingOf(x) };
}
export function missingOf(x: ReviewInput): string[] {
  const pages = x.pages.map((_, i) => i).filter((i) => !x.info.pagesRead.includes(i));
  return [x.missed.length ? `Máy bỏ sót ${x.missed.length} khuông nhạc` : '', x.lost.length ? `Máy bỏ mất ${x.lost.length} ô` : '', pages.length ? `Trang ${pages.map((i) => i + 1).join(', ')} không có nhạc hoặc không đọc được` : ''].filter(Boolean);
}
