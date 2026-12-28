import type { Levels } from '../audio/mixer';
import type { PracticeConfig } from '../playback/session';

export interface SongPrefs { cfg: PracticeConfig; scale: number; levels: Levels; profile: string; voicePick: 'auto' | 'nu' | 'nam'; soloView: boolean; zoom: number }
export interface GlobalPrefs { offsetMs: number; keys: Record<string, string>; lastSample: string; scrollLock: boolean }
const P = 'kuvko:';
const mem = new Map<string, string>();
/** Ghi vào localStorage; nếu trình duyệt chặn thì giữ tạm trong bộ nhớ, app vẫn chạy. */
export const store = {
  persistent: (() => { try { localStorage.setItem(P + 'thu', '1'); localStorage.removeItem(P + 'thu'); return true; } catch { return false; } })(),
  get<T>(k: string): T | null { try { const s = this.persistent ? localStorage.getItem(P + k) : mem.get(k); return s ? (JSON.parse(s) as T) : null; } catch { return null; } },
  /** Trả về false nếu chỉ giữ được tạm trong bộ nhớ. */
  set(k: string, v: unknown): boolean { const s = JSON.stringify(v); try { if (this.persistent) { localStorage.setItem(P + k, s); return true; } } catch { /* hết chỗ: giữ tạm */ } mem.set(k, s); return false; },
  clear() { mem.clear(); try { Object.keys(localStorage).filter((k) => k.startsWith(P)).forEach((k) => localStorage.removeItem(k)); } catch { /* không có quyền */ } },
};

/** Bài đã duyệt từ ảnh, giữ lại để mở lần sau khỏi phải duyệt lại. */
export interface KeptSong { title: string; xml: string }
const KEPT = 'anh', KEPT_MAX = 12;
export const kept = {
  list: () => store.get<KeptSong[]>(KEPT) ?? [],
  add: (title: string, xml: string) => store.set(KEPT, [{ title, xml }, ...kept.list().filter((s) => s.title !== title)].slice(0, KEPT_MAX)),
  remove: (title: string) => store.set(KEPT, kept.list().filter((s) => s.title !== title)),
};
