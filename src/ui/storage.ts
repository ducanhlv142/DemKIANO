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
  set(k: string, v: unknown) { const s = JSON.stringify(v); try { if (this.persistent) { localStorage.setItem(P + k, s); return; } } catch { /* hết chỗ: giữ tạm */ } mem.set(k, s); },
  clear() { mem.clear(); try { Object.keys(localStorage).filter((k) => k.startsWith(P)).forEach((k) => localStorage.removeItem(k)); } catch { /* không có quyền */ } },
};
