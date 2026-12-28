import type { Syllable } from '../model/pitch';
import demBin from '../voice/dem.bin?url';
import demMeta from '../voice/dem.json';
import nuMeta from '../voice/nu.json';
import nu2Meta from '../voice/nu2.json';
import nu3Meta from '../voice/nu3.json';
import treMeta from '../voice/tre.json';
import namMeta from '../voice/nam.json';
import nam2Meta from '../voice/nam2.json';
import nam3Meta from '../voice/nam3.json';
import tramMeta from '../voice/tram.json';

export interface SungSample { midi: number; vowel: number; loopStart: number; loopEnd: number; main: AudioBuffer; coda: AudioBuffer | null }
export type VoiceId = 'nu' | 'nu2' | 'nu3' | 'tre' | 'nam' | 'nam2' | 'nam3' | 'tram';
export interface SungVoice { id: VoiceId; low: number; high: number; syl: Record<Syllable, SungSample[]> }
export interface VoiceBank { voices: Map<VoiceId, SungVoice>; count: Map<number, AudioBuffer> }
type Meta = typeof nuMeta;
const urls = import.meta.glob('../voice/*.bin', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
/** Số mẫu âm mà tệp .bin phải có, để phát hiện tải thiếu. */
const total = (m: { items: { main?: number[]; coda?: number[]; at?: number[] }[] }) => m.items.reduce((s, i) => s + (i.main?.[1] ?? 0) + (i.coda?.[1] ?? 0) + (i.at?.[1] ?? 0), 0);
const def = (id: VoiceId, name: string, about: string, meta: unknown, core = false) => ({ id, name, about, core, meta: meta as Meta, url: urls[`../voice/${id}.bin`]!, bytes: total(meta as Meta) * 2, low: (meta as Meta).low - 2, high: (meta as Meta).high + 2 });
/** `core`: hai giọng luôn có sẵn khi mất mạng; các giọng khác tải khi người dùng chọn. `low`/`high` là vùng đã đo (MIDI, kể cả ±2 bán âm quanh mẫu ngoài cùng). */
export const VOICES = [
  def('nu', 'Nữ 1', 'Giọng mặc định', nuMeta, true),
  def('nu2', 'Nữ 2', 'Người nói khác, âm sắc tối hơn Nữ 1', nu2Meta),
  def('nu3', 'Nữ 3', 'Gần với Nữ 1', nu3Meta),
  def('tre', 'Giọng trẻ', 'Dựng từ Nữ 3, khoang miệng thu nhỏ', treMeta),
  def('nam', 'Nam 1', 'Giọng mặc định cho dòng nhạc thấp', namMeta, true),
  def('nam2', 'Nam 2', 'Gần với Nam 1', nam2Meta),
  def('nam3', 'Nam 3', 'Người nói khác hẳn Nam 1', nam3Meta),
  def('tram', 'Nam trầm', 'Dựng từ Nam 2, hát được thấp nhất', tramMeta),
];
export const voiceOf = (id: VoiceId) => VOICES.find((v) => v.id === id) ?? VOICES[0]!;

async function read(url: string): Promise<Int16Array> {
  if (url.startsWith('data:')) {
    const s = atob(url.slice(url.indexOf(',') + 1)), b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return new Int16Array(b.buffer);
  }
  let r: Response;
  try { r = await fetch(url); } catch { throw new Error('mất mạng và máy chưa có tệp giọng này'); }
  if (!r.ok) throw new Error(`máy chủ báo lỗi ${r.status}`);
  return new Int16Array(await r.arrayBuffer());
}
const cache = new Map<string, Promise<Int16Array>>();
/** Mỗi tệp chỉ tải một lần; tải hỏng thì lần sau thử lại. */
function pcm(url: string, samples: number): Promise<Int16Array> {
  let p = cache.get(url);
  if (!p) {
    p = read(url).then((d) => { if (d.length !== samples) throw new Error('tệp giọng tải về bị thiếu'); return d; });
    cache.set(url, p); p.catch(() => cache.delete(url));
  }
  return p;
}
function buffer(ctx: BaseAudioContext, src: Int16Array, at: number[], sr: number): AudioBuffer {
  const b = ctx.createBuffer(1, at[1]!, sr), ch = b.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = src[at[0]! + i]! / 32768;
  return b;
}
export async function loadVoice(ctx: BaseAudioContext, id: VoiceId): Promise<SungVoice> {
  const { meta, url, low, high } = voiceOf(id), data = await pcm(url, total(meta));
  const syl = { do: [], re: [], mi: [], fa: [], sol: [], la: [], si: [] } as Record<Syllable, SungSample[]>;
  for (const it of meta.items as { syl: string; midi: number; vowel: number; loopStart: number; loopEnd: number; main: number[]; coda?: number[] }[])
    syl[it.syl as Syllable].push({ midi: it.midi, vowel: it.vowel, loopStart: it.loopStart, loopEnd: it.loopEnd, main: buffer(ctx, data, it.main, meta.sampleRate), coda: it.coda ? buffer(ctx, data, it.coda, meta.sampleRate) : null });
  return { id, low, high, syl };
}
export async function loadCount(ctx: BaseAudioContext): Promise<Map<number, AudioBuffer>> {
  const d = await pcm(demBin, total(demMeta));
  return new Map(demMeta.items.map((i) => [i.n, buffer(ctx, d, i.at, demMeta.sampleRate)]));
}
export async function loadBank(ctx: BaseAudioContext, id: VoiceId): Promise<VoiceBank> {
  const [v, count] = await Promise.all([loadVoice(ctx, id), loadCount(ctx)]);
  return { voices: new Map([[id, v]]), count };
}
/** Tự chọn giữa hai giọng mặc định: giọng phủ được nhiều nốt hơn; ngang nhau thì dùng giọng nữ. */
export function pickVoice(midis: number[]): VoiceId {
  const cover = (id: VoiceId) => { const v = voiceOf(id); return midis.filter((m) => m >= v.low && m <= v.high).length; };
  return cover('nam') > cover('nu') ? 'nam' : 'nu';
}
