import type { Segment } from '../playback/session';
import { loadBank, type VoiceId } from './bank';
import { buildBuses, type Levels } from './mixer';
import { schedule } from './synth';

export interface OfflineOptions { scale?: number; levels: Levels; voice: VoiceId; /** Số bán âm dời dòng hát */ shift?: number; sampleRate?: number; tail?: number }
/** Dựng âm thanh ngoại tuyến bằng đúng các hàm phát của chế độ thời gian thực. */
export async function renderOffline(segments: Segment[], o: OfflineOptions): Promise<AudioBuffer> {
  const scale = o.scale ?? 1, sr = o.sampleRate ?? 44100;
  const dur = segments.reduce((s, x) => s + x.dur / scale, 0) + (o.tail ?? 0.3);
  const ctx = new OfflineAudioContext(1, Math.ceil(dur * sr), sr);
  const bank = await loadBank(ctx, o.voice);
  const { bus } = buildBuses(ctx, o.levels);
  let origin = 0;
  for (const s of segments) {
    for (const e of s.events) schedule({ ctx, bus, bank, voice: o.voice, shift: o.shift ?? 0 }, e.layer, e.p, origin + e.t / scale, origin + (e.t + e.d) / scale);
    origin += s.dur / scale;
  }
  return ctx.startRendering();
}
export function toWav(buf: AudioBuffer): Blob {
  const d = buf.getChannelData(0), v = new DataView(new ArrayBuffer(44 + d.length * 2));
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i]!)) * 32767, true);
  return new Blob([v.buffer], { type: 'audio/wav' });
}
