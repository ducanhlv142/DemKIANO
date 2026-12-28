import type { Syllable } from '../model/pitch';
import nuBin from '../voice/nu.bin?url';
import namBin from '../voice/nam.bin?url';
import demBin from '../voice/dem.bin?url';
import nuMeta from '../voice/nu.json';
import namMeta from '../voice/nam.json';
import demMeta from '../voice/dem.json';

export interface SungSample { midi: number; vowel: number; loopStart: number; loopEnd: number; main: AudioBuffer; coda: AudioBuffer | null }
export interface SungVoice { id: 'nu' | 'nam'; low: number; high: number; syl: Record<Syllable, SungSample[]> }
export interface VoiceBank { nu: SungVoice; nam: SungVoice; count: Map<number, AudioBuffer> }
/** Vùng cao độ đã đo và nhận dạng được tên nốt (MIDI, tính cả ±2 bán âm quanh mẫu ngoài cùng). */
export const VERIFIED = { nu: { low: nuMeta.low - 2, high: nuMeta.high + 2 }, nam: { low: namMeta.low - 2, high: namMeta.high + 2 } };

async function pcm(url: string): Promise<Int16Array> {
  if (url.startsWith('data:')) {
    const s = atob(url.slice(url.indexOf(',') + 1)), b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return new Int16Array(b.buffer);
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Không tải được giọng (${r.status})`);
  return new Int16Array(await r.arrayBuffer());
}
function buffer(ctx: BaseAudioContext, src: Int16Array, at: number[], sr: number): AudioBuffer {
  const b = ctx.createBuffer(1, at[1]!, sr), ch = b.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = src[at[0]! + i]! / 32768;
  return b;
}
function voice(ctx: BaseAudioContext, meta: typeof nuMeta, data: Int16Array): SungVoice {
  const syl = { do: [], re: [], mi: [], fa: [], sol: [], la: [], si: [] } as Record<Syllable, SungSample[]>;
  for (const it of meta.items as { syl: string; midi: number; vowel: number; loopStart: number; loopEnd: number; main: number[]; coda?: number[] }[])
    syl[it.syl as Syllable].push({ midi: it.midi, vowel: it.vowel, loopStart: it.loopStart, loopEnd: it.loopEnd, main: buffer(ctx, data, it.main, meta.sampleRate), coda: it.coda ? buffer(ctx, data, it.coda, meta.sampleRate) : null });
  return { id: meta.id as 'nu' | 'nam', low: meta.low - 2, high: meta.high + 2, syl };
}
let raw: Promise<[Int16Array, Int16Array, Int16Array]> | null = null;
export async function loadBank(ctx: BaseAudioContext): Promise<VoiceBank> {
  raw ??= Promise.all([pcm(nuBin), pcm(namBin), pcm(demBin)]).catch((e: unknown) => { raw = null; throw e; });
  const [a, b, c] = await raw;
  return { nu: voice(ctx, nuMeta, a), nam: voice(ctx, namMeta as typeof nuMeta, b), count: new Map(demMeta.items.map((i) => [i.n, buffer(ctx, c, i.at, demMeta.sampleRate)])) };
}
/** Chọn giọng phủ được nhiều nốt nhất; ngang nhau thì dùng giọng nữ. */
export function pickVoice(midis: number[]): 'nu' | 'nam' {
  const cover = (v: { low: number; high: number }) => midis.filter((m) => m >= v.low && m <= v.high).length;
  return cover(VERIFIED.nam) > cover(VERIFIED.nu) ? 'nam' : 'nu';
}
