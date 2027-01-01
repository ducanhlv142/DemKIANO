import type { VoiceId } from '../audio/bank';
import type { Levels } from '../audio/mixer';
import type { PracticeConfig } from '../playback/session';
import type { Motion, StageId } from './stage/stages';

export interface SongPrefs { cfg: PracticeConfig; scale: number; levels: Levels; profile: string; soloView: boolean; zoom: number }
/** Bài mở gần nhất: bài mẫu hoặc bài đã lưu trên máy. */
export interface LastSong { kind: 'mau' | 'luu'; id: string; title: string; range: string; bpm: string }
export interface GlobalPrefs { instrument?: string; strings?: number[]; backingVoice?: VoiceId; offsetMs: number; keys: Record<string, string>; voicePick: 'auto' | VoiceId; /** Hát ở quãng tám vừa giọng, hay đúng quãng tám bản nhạc */ singOctave: 'vua' | 'goc'; /** Đọc nốt theo Đồ Rê Mi hay theo số 1 2 3 */ names: 'doremi' | 'so'; awake: boolean; last: LastSong | null; scrollLock: boolean; stage: StageId; motion: Motion }
const P = 'kuvko:';
const mem = new Map<string, string>();
/** Ghi vào localStorage; nếu trình duyệt chặn thì giữ tạm trong bộ nhớ, app vẫn chạy. */
export const store = {
  persistent: (() => { try { localStorage.setItem(P + 'thu', '1'); localStorage.removeItem(P + 'thu'); return true; } catch { return false; } })(),
  get<T>(k: string): T | null { try { const s = this.persistent ? localStorage.getItem(P + k) : mem.get(k); return s ? (JSON.parse(s) as T) : null; } catch { return null; } },
  /** Trả về false nếu chỉ giữ được tạm trong bộ nhớ. */
  set(k: string, v: unknown): boolean { const s = JSON.stringify(v); try { if (this.persistent) { localStorage.setItem(P + k, s); return true; } } catch { /* hết chỗ: giữ tạm */ } mem.set(k, s); return false; },
  drop(k: string) { mem.delete(k); try { localStorage.removeItem(P + k); } catch { /* không có quyền */ } },
  clear() { mem.clear(); try { Object.keys(localStorage).filter((k) => k.startsWith(P)).forEach((k) => localStorage.removeItem(k)); } catch { /* không có quyền */ } },
};
