import type { Syllable } from '../model/pitch';
import demBin from '../voice/dem.bin?url';
import demMeta from '../voice/dem.json';
import demNamBin from '../voice/dem_nam.bin?url';
import demNamMeta from '../voice/dem_nam.json';
import nuMeta from '../voice/nu.json';
import nu2Meta from '../voice/nu2.json';
import treMeta from '../voice/tre.json';
import namMeta from '../voice/nam.json';
import nam3Meta from '../voice/nam3.json';
import tramMeta from '../voice/tram.json';

import jennifer from '../voice/jennifer.json';
import chengu from '../voice/chengu.json';
import katy from '../voice/katy.json';

export interface SungSample { midi: number; vowel: number; loopStart: number; loopEnd: number; main: AudioBuffer; coda: AudioBuffer | null }
export type VoiceId = 'nu' | 'nu2' | 'tre' | 'nam' | 'nam3' | 'tram' | 'jennifer' | 'chengu' | 'katy';
export interface SungVoice { id: VoiceId; low: number; high: number; syl: Record<Syllable, SungSample[]> }
export interface VoiceBank { voices: Map<VoiceId, SungVoice>; count: Map<number, AudioBuffer> }
type Meta = typeof nuMeta;
const urls = import.meta.glob('../voice/*.bin', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
/** Số mẫu âm mà tệp .bin phải có, để phát hiện tải thiếu. */
const total = (m: { items: { main?: number[]; coda?: number[]; at?: number[] }[] }) => m.items.reduce((s, i) => s + (i.main?.[1] ?? 0) + (i.coda?.[1] ?? 0) + (i.at?.[1] ?? 0), 0);
/** `mid`: cao độ giữa tầm mà lời nghe rõ nhất; hát quá cao thì nguyên âm nhòe vào nhau. */
const def = (id: VoiceId, name: string, about: string, meta: unknown, mid: number, male = false, core = false) => ({ id, name, about, mid, male, core, meta: meta as Meta, url: urls[`../voice/${id}.bin`]!, bytes: total(meta as Meta) * 2, low: (meta as Meta).low - 2, high: (meta as Meta).high + 2 });
/** `core`: hai giọng luôn có sẵn khi mất mạng; các giọng khác tải khi người dùng chọn. `low`/`high` là vùng đã đo (MIDI, kể cả ±2 bán âm quanh mẫu ngoài cùng). */
export const VOICES = [
  def('nu', 'Nữ 1', 'Giọng mặc định, sáng', nuMeta, 62, false, true),
  def('nu2', 'Nữ trầm', 'Người khác, tối và dày hơn', nu2Meta, 59),
  def('tre', 'Giọng trẻ', 'Sáng và mỏng như trẻ em', treMeta, 65),
  def('nam', 'Nam 1', 'Giọng nam mặc định', namMeta, 51, true, true),
  def('nam3', 'Nam 2', 'Người khác Nam 1', nam3Meta, 51, true),
  def('tram', 'Nam trầm', 'Trầm nhất', tramMeta, 46, true),
  def('jennifer', 'Jennifer', 'Nữ · bản thu đã chỉnh cao độ', jennifer, 63),
  def('chengu', 'Chengu', 'Nam · bản thu đã chỉnh cao độ', chengu, 52, true),
  def('katy', 'Katy', 'Nữ · bản thu đã chỉnh cao độ', katy, 65),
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
/** Giọng đếm cùng giới với giọng xướng âm. */
export async function loadCount(ctx: BaseAudioContext, male: boolean): Promise<Map<number, AudioBuffer>> {
  const [url, meta] = male ? [demNamBin, demNamMeta] : [demBin, demMeta], d = await pcm(url, total(meta));
  return new Map(meta.items.map((i) => [i.n, buffer(ctx, d, i.at, meta.sampleRate)]));
}
export async function loadBank(ctx: BaseAudioContext, id: VoiceId): Promise<VoiceBank> {
  const [v, count] = await Promise.all([loadVoice(ctx, id), loadCount(ctx, voiceOf(id).male)]);
  return { voices: new Map([[id, v]]), count };
}
/** Tự chọn giữa hai giọng mặc định: giọng phủ được nhiều nốt hơn; ngang nhau thì dùng giọng nữ. */
export function pickVoice(midis: number[]): VoiceId {
  const cover = (id: VoiceId) => { const v = voiceOf(id); return midis.filter((m) => m >= v.low && m <= v.high).length; };
  return cover('nam') > cover('nu') ? 'nam' : 'nu';
}
/**
 * Số bán âm dời cả dòng hát (bội của 12) để vừa tầm giọng và nghe rõ lời. Tên nốt không đổi, đàn mẫu vẫn đúng quãng tám gốc.
 */
export function octaveFor(id: VoiceId, midis: number[]): number {
  if (!midis.length) return 0;
  const v = voiceOf(id), med = [...midis].sort((a, b) => a - b)[midis.length >> 1]!;
  const score = (k: number) => 300 * (midis.filter((m) => m + k >= v.low && m + k <= v.high).length / midis.length) - Math.abs(med + k - v.mid);
  return [0, -12, -24, 12, 24, -36].reduce((a, b) => (score(b) > score(a) ? b : a));
}
