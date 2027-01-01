import type { Layer } from '../playback/session';
import { loadCount, loadVoice, voiceOf, type VoiceBank, type VoiceId } from './bank';
import { schedule, type Backing, type Mixer } from './synth';
import type { Clock } from './engine';

export const LAYERS: Layer[] = ['click', 'count', 'sing', 'model', 'accomp'];
export type Levels = Record<Layer, { vol: number; mute: boolean }>;

export function buildBuses(ctx: BaseAudioContext, levels: Levels) {
  const master = ctx.createGain(); master.gain.value = 0.85; master.connect(ctx.destination);
  const bus = {} as Record<Layer, GainNode>;
  for (const l of LAYERS) { const g = ctx.createGain(); g.gain.value = gainOf(levels[l]); g.connect(master); bus[l] = g; }
  return { master, bus };
}
const gainOf = (l: { vol: number; mute: boolean }) => (l.mute ? 0 : l.vol ** 1.6);

/** Bộ trộn thời gian thực trên AudioContext của trình duyệt. */
export class LiveMixer implements Clock {
  readonly ctx: AudioContext;
  private m: Mixer;
  private buses;
  private bank: VoiceBank = { voices: new Map(), count: new Map() };
  private want = 0;
  private counts = new Map<boolean, VoiceBank['count']>();
  bankError: string | null = null;
  constructor(levels: Levels) {
    // iPhone gạt im lặng thì Web Audio tắt tiếng, trừ khi trang báo mình là trình phát nhạc
    const session = (navigator as { audioSession?: { type: string } }).audioSession; if (session) session.type = 'playback';
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.buses = buildBuses(this.ctx, levels);
    this.m = { ctx: this.ctx, bus: this.buses.bus, bank: this.bank, voice: 'nu', shift: 0 };
  }
  now() { return this.ctx.currentTime; }
  /** Thời điểm đang thực sự ra loa, theo ước lượng của trình duyệt. */
  heardNow() { const l = this.ctx.outputLatency; return this.ctx.currentTime - (Number.isFinite(l) && l > 0 ? l : this.ctx.baseLatency || 0); }
  /** Nạp giọng đếm và giọng xướng âm rồi mới đổi sang. Đang phát thì giọng cũ hát tiếp tới khi giọng mới sẵn sàng. Không nạp được thì lùi về giọng đang có. */
  async setVoice(id: VoiceId, shift = 0, backing?: Backing): Promise<void> {
    const asked = ++this.want; let err: string | null = null; const say = (e: unknown) => (e instanceof Error ? e.message : String(e));
    const male = voiceOf(id).male; let count = this.counts.get(male);
    if (!count) try { count = await loadCount(this.ctx, male); this.counts.set(male, count); } catch (e) { err = `Không tải được giọng đếm: ${say(e)}.`; }
    if (!this.bank.voices.has(id)) try { this.bank.voices.set(id, await loadVoice(this.ctx, id)); } catch (e) {
      if (this.want !== asked) return;
      err = `Không tải được giọng ${voiceOf(id).name}: ${say(e)}.`;
      for (const d of ['nu', 'nam'] as const) if (!this.bank.voices.has(d)) try { this.bank.voices.set(d, await loadVoice(this.ctx, d)); } catch { /* thử giọng kia */ }
      const alt = (['nu', 'nam'] as const).find((d) => this.bank.voices.has(d));
      err += alt ? ` Đang hát bằng ${voiceOf(alt).name}.` : ' Đang dùng âm dẫn cao độ, chưa phải xướng âm.'; id = alt ?? id;
    }
    if (this.want !== asked) return; // người dùng đã chọn giọng khác trong lúc chờ
    if (backing && !this.bank.voices.has(backing.voice)) {
      try { this.bank.voices.set(backing.voice, await loadVoice(this.ctx, backing.voice)); }
      catch (e) { err = (err ?? '') + ' Không tải được giọng bè. Dùng âm dẫn cho bè phụ. ' + say(e); }
    }
    if (this.want !== asked) return;
    this.m.backing = backing;
    this.m.voice = id; this.m.shift = shift; if (count) this.bank.count = count; this.bankError = err;
  }
  setLevels(levels: Levels) { for (const l of LAYERS) this.buses.bus[l].gain.setTargetAtTime(gainOf(levels[l]), this.ctx.currentTime, 0.015); }
  play: Clock['play'] = (layer, p, s, e) => schedule(this.m, layer, p, s, e);
}
