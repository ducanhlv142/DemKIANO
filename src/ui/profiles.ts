import type { Part, Score } from '../model/types';
import type { CountMode, Timbre } from '../playback/session';

/** Hồ sơ nhạc cụ chỉ đặt giá trị mặc định; người dùng đổi được hết. */
export interface Profile { id: string; name: string; timbre: Timbre; sing: boolean; countMode: CountMode; note?: string }
export const PROFILES: Profile[] = [
  { id: 'sao', name: 'Sáo', timbre: 'sustain', sing: true, countMode: 'leadin' },
  { id: 'violin', name: 'Violin', timbre: 'sustain', sing: true, countMode: 'leadin' },
  { id: 'giong', name: 'Giọng hát', timbre: 'sustain', sing: true, countMode: 'leadin' },
  { id: 'piano', name: 'Piano', timbre: 'pluck', sing: true, countMode: 'leadin', note: 'Chọn khuông muốn tập; khuông còn lại thành bè đệm. Khuông trên không nhất thiết là tay phải.' },
  { id: 'guitar', name: 'Guitar', timbre: 'pluck', sing: false, countMode: 'leadin', note: 'App phát các nốt hợp âm ghi trong bản nhạc và báo lúc đổi hợp âm. Chưa có TAB, thế bấm hay điệu quạt.' },
  { id: 'ukulele', name: 'Ukulele', timbre: 'pluck', sing: false, countMode: 'leadin', note: 'App phát các nốt hợp âm ghi trong bản nhạc và báo lúc đổi hợp âm. Chưa có TAB, thế bấm hay điệu quạt.' },
  { id: 'tranh', name: 'Đàn tranh', timbre: 'tranh', sing: true, countMode: 'leadin', note: 'Âm đàn tranh tổng hợp, không thu từ đàn thật. Chưa mô phỏng rung, nhấn, láy.' },
  { id: 'tyba', name: 'Đàn tỳ bà', timbre: 'tyba', sing: true, countMode: 'leadin', note: 'Âm đàn tỳ bà tổng hợp, không thu từ đàn thật. Chưa mô phỏng vê, nhấn, chụp.' },
  { id: 'clarinet', name: 'Clarinet Si giáng', timbre: 'reed', sing: true, countMode: 'leadin', note: 'Độ chuyển âm lấy từ bản nhạc, không cộng thêm.' },
  { id: 'trong', name: 'Trống, bộ gõ', timbre: 'pluck', sing: false, countMode: 'always', note: 'Hướng dẫn theo tiết tấu và phách, không gán tên Đô Rê Mi.' },
  { id: 'khac', name: 'Nhạc cụ khác', timbre: 'sustain', sing: true, countMode: 'leadin' },
];
export const profileOf = (id: string) => PROFILES.find((p) => p.id === id) ?? PROFILES.at(-1)!;
export function guessProfile(part: Part, score: Score): string {
  if (part.percussion) return 'trong';
  const n = part.name.toLowerCase();
  for (const [re, id] of [[/clarinet/, 'clarinet'], [/ukulele/, 'ukulele'], [/guitar|ghi ?ta/, 'guitar'], [/tranh|zither|zheng|koto/, 'tranh'], [/t[ỳì] ?b[àa]|pipa/, 'tyba'], [/piano|klavier|keyboard/, 'piano'], [/violin|vĩ cầm/, 'violin'], [/flute|sáo/, 'sao'], [/voice|vocal|giọng|soprano|alto|tenor|bass$/, 'giong']] as const) if (re.test(n)) return id;
  if (part.staves > 1) return 'piano';
  return score.parts.length ? 'khac' : 'khac';
}
