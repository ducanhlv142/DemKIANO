import type { Part, Score } from '../model/types';
import type { CountMode, Timbre } from '../playback/session';

/** Hồ sơ nhạc cụ chỉ đặt giá trị mặc định; người dùng đổi được hết. */
export interface Profile { id: string; name: string; timbre: Timbre; sing: boolean; countMode: CountMode; note?: string }
export const PROFILES: Profile[] = [
  { id: 'sao', name: 'Sáo / Flute', timbre: 'flute', sing: true, countMode: 'leadin' },
  { id: 'violin', name: 'Violin', timbre: 'violin', sing: true, countMode: 'leadin' },
  { id: 'giong', name: 'Giọng hát', timbre: 'sustain', sing: true, countMode: 'leadin' },
  { id: 'piano', name: 'Piano', timbre: 'pluck', sing: true, countMode: 'leadin', note: 'Chọn khuông cần đọc. Muốn nghe hai dòng, chọn Cả hai trong Âm thanh.' },
  { id: 'guitar', name: 'Guitar', timbre: 'guitar', sing: true, countMode: 'leadin', note: 'Đọc một nốt trong mỗi hợp âm. Chọn nốt cao hoặc thấp trong Xướng âm.' },
  { id: 'ukulele', name: 'Ukulele', timbre: 'uke', sing: true, countMode: 'leadin', note: 'Đọc một nốt trong mỗi hợp âm. Chọn nốt cao hoặc thấp trong Xướng âm.' },
  { id: 'tranh', name: 'Đàn tranh', timbre: 'tranh', sing: true, countMode: 'leadin', note: 'Đọc cao độ và trường độ ghi trong bài. Đoạn lướt chỉ đọc những nốt có trên bản.' },
  { id: 'tyba', name: 'Đàn tỳ bà', timbre: 'tyba', sing: true, countMode: 'leadin', note: 'Đọc tên nốt theo dòng bạn tập.' },
  { id: 'clarinet', name: 'Clarinet Si giáng', timbre: 'reed', sing: true, countMode: 'leadin', note: 'Độ chuyển âm lấy từ bản nhạc, không cộng thêm.' },
  { id: 'trong', name: 'Trống, bộ gõ', timbre: 'pluck', sing: true, countMode: 'always', note: 'Đếm phách và gõ tiết tấu ghi trên bản.' },
  { id: 'bass', name: 'Bass', timbre: 'bass', sing: true, countMode: 'leadin' },
  { id: 'sax', name: 'Saxophone', timbre: 'sax', sing: true, countMode: 'rests' },
  { id: 'bau', name: 'Đàn bầu', timbre: 'bau', sing: true, countMode: 'leadin' },
  { id: 'nguyet', name: 'Đàn nguyệt', timbre: 'nguyet', sing: true, countMode: 'leadin' },
  { id: 'nhi', name: 'Đàn nhị', timbre: 'nhi', sing: true, countMode: 'leadin' },
  { id: 'khac', name: 'Nhạc cụ khác', timbre: 'sustain', sing: true, countMode: 'leadin' },
];
export const profileOf = (id: string) => PROFILES.find((p) => p.id === id) ?? PROFILES.at(-1)!;
export function guessProfile(part: Part, score: Score): string {
  if (part.percussion) return 'trong';
  const n = part.name.toLowerCase();
  for (const [re, id] of [[/saxophone|\bsax\b/, 'sax'], [/bass guitar|electric bass|guitar bass|^bass$/, 'bass'], [/đàn bầu/, 'bau'], [/nguyệt/, 'nguyet'], [/đàn nhị|erhu/, 'nhi'], [/clarinet/, 'clarinet'], [/ukulele/, 'ukulele'], [/guitar|ghi ?ta/, 'guitar'], [/tranh|zither|zheng|koto/, 'tranh'], [/t[ỳì] ?b[àa]|pipa/, 'tyba'], [/piano|klavier|keyboard/, 'piano'], [/violin|vĩ cầm/, 'violin'], [/flute|sáo/, 'sao'], [/voice|vocal|giọng|soprano|alto|tenor|bass$/, 'giong']] as const) if (re.test(n)) return id;
  if (part.staves > 1) return 'piano';
  return score.parts.length ? 'khac' : 'khac';
}

export const SAMPLE_BY_PROFILE: Record<string, string> = {
  piano: 'piano-hai-khuong', sao: 'sao-vao-lai', guitar: 'guitar-hop-am',
  violin: 'violin-ngan-dai', clarinet: 'clarinet-si-giang', trong: 'trong-co-ban',
  giong: 'nhip-6-8', tranh: 'tranh-luot-day',
};
export function matchingPart(score: Score, id: string) {
  const match = score.parts.find((part) => guessProfile(part, score) === id);
  return match?.index ?? score.parts.find((part) => !part.percussion)?.index ?? 0;
}
