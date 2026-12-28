import type { Layer } from '../playback/session';
import { loadBank, type VoiceBank } from './bank';
import { schedule, type Mixer } from './synth';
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
  bankError: string | null = null;
  readonly ready: Promise<void>;
  constructor(levels: Levels) {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.buses = buildBuses(this.ctx, levels);
    this.m = { ctx: this.ctx, bus: this.buses.bus, bank: null, voice: 'nu' };
    this.ready = loadBank(this.ctx).then((b: VoiceBank) => { this.m.bank = b; }, (e: unknown) => { this.bankError = e instanceof Error ? e.message : String(e); });
  }
  now() { return this.ctx.currentTime; }
  /** Thời điểm đang thực sự ra loa, theo ước lượng của trình duyệt. */
  heardNow() { const l = this.ctx.outputLatency; return this.ctx.currentTime - (Number.isFinite(l) && l > 0 ? l : this.ctx.baseLatency || 0); }
  setVoice(v: 'nu' | 'nam') { this.m.voice = v; }
  setLevels(levels: Levels) { for (const l of LAYERS) this.buses.bus[l].gain.setTargetAtTime(gainOf(levels[l]), this.ctx.currentTime, 0.015); }
  play: Clock['play'] = (layer, p, s, e) => schedule(this.m, layer, p, s, e);
}
