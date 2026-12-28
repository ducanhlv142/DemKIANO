import { useCallback, useEffect, useRef, useState } from 'react';
import { Engine, type Position } from '../audio/engine';
import { LiveMixer, type Levels } from '../audio/mixer';
import type { Segment, Session } from '../playback/session';
import { Painter } from './painter';

export type PlayState = 'idle' | 'loading' | 'playing' | 'paused' | 'interrupted';
interface Args { session: Session | null; scale: number; levels: Levels; voice: 'nu' | 'nam'; offsetMs: number; overlay: () => HTMLElement | null; hud: () => HTMLElement | null }

/** Cầu nối React ↔ bộ phát. React chỉ biết trạng thái nút; vị trí nhạc nằm ở đồng hồ âm thanh. */
export function usePlayer(a: Args) {
  const [state, setState] = useState<PlayState>('idle');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const args = useRef(a); 
  const mixer = useRef<LiveMixer | null>(null), engine = useRef<Engine | null>(null);
  const held = useRef<Position | null>(null);
  const stateRef = useRef<PlayState>('idle');
  const [painter] = useState(() => new Painter(() => args.current.overlay(), () => args.current.hud()));
  const go = useCallback((s: PlayState) => { stateRef.current = s; setState(s); }, []);
  const wake = useRef<{ release(): Promise<void> } | null>(null);
  useEffect(() => { args.current = a; });

  const getSeg = useCallback((i: number) => args.current.session?.at(i) ?? null, []);
  const halt = useCallback((s: PlayState) => {
    const p = engine.current?.stop() ?? null;
    void wake.current?.release().catch(() => undefined); wake.current = null;
    if (s === 'idle') { held.current = null; painter.reset(); } else if (p) held.current = p;
    go(s);
  }, [go, painter]);

  const begin = useCallback(async (index: number, t: number, lead = false) => {
    if (!args.current.session) return;
    if (!mixer.current) {
      mixer.current = new LiveMixer(args.current.levels);
      engine.current = new Engine(mixer.current);
      engine.current.onEnd = () => halt('idle');
      const ctx = mixer.current.ctx;
      ctx.addEventListener('statechange', () => { if (ctx.state !== 'running' && stateRef.current === 'playing') halt('interrupted'); });
    }
    const m = mixer.current;
    go('loading');
    await m.ctx.resume();
    await m.ready;
    setVoiceError(m.bankError);
    if (stateRef.current !== 'loading') return;
    m.setVoice(args.current.voice); m.setLevels(args.current.levels);
    const s = args.current.session;
    if (lead) {
      // Vào lại sau gián đoạn: đếm một ô rồi chơi tiếp từ đầu ô đang dở.
      const seg = s.at(index);
      if (seg?.kind === 'count') t = 0;
      else if (seg) {
        const pm = [...s.perf.measures].reverse().find((x) => x.t <= t + 1e-6)!;
        const c: Segment = { ...s.countSegment(1, pm.index), next: seg.kind };
        // Lượt 0 là đếm; lượt 1 là phần còn lại của lượt cũ; sau đó như thường.
        engine.current!.start((i) => (i === index - 1 ? c : getSeg(i)), args.current.scale, index - 1, 0);
        engine.current!.skipInto(index, pm.t);
        go('playing'); void keepAwake(); return;
      }
    }
    engine.current!.start(getSeg, args.current.scale, index, t);
    go('playing'); void keepAwake();
    async function keepAwake() { try { wake.current = await (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen') ?? null; } catch { /* không bắt buộc */ } }
  }, [getSeg, go, halt]);

  const toggle = useCallback(() => {
    const s = stateRef.current;
    if (s === 'playing' || s === 'loading') halt('paused');
    else if (s === 'interrupted' && held.current) void begin(held.current.index, held.current.t, true);
    else if (s === 'paused' && held.current) void begin(held.current.index, held.current.t);
    else void begin(0, 0);
  }, [begin, halt]);
  const toA = useCallback(() => { const p = stateRef.current === 'playing'; halt('idle'); if (p) void begin(0, 0); }, [begin, halt]);
  /** Phát từ một ô trong đoạn, giữ nguyên lượt hiện tại. */
  const seek = useCallback((measure: number) => {
    const s = args.current.session; if (!s) return;
    const pm = s.perf.measures.find((m) => m.index === measure); if (!pm) return;
    const cur = engine.current?.playing ? engine.current.position() : held.current;
    let i = cur?.index ?? 0;
    while (s.at(i)?.kind === 'count') i++;
    const was = stateRef.current;
    halt('paused');
    const seg = s.at(i); if (!seg) return;
    held.current = { index: i, seg, t: pm.t }; painter.reset();
    if (was === 'playing') void begin(i, pm.t);
  }, [begin, halt, painter]);

  // Đổi tốc độ hay các lớp trong lúc phát
  const { session, scale, levels, voice } = a;
  const prev = useRef<Session | null>(null);
  useEffect(() => {
    const e = engine.current, old = prev.current; prev.current = session;
    if (!session || !old || old === session) { if (e?.playing) e.update(scale); return; }
    const same = old.score === session.score && (['from', 'to', 'mode', 'countBars', 'recount', 'demoOnce', 'loop'] as const).every((k) => old.cfg[k] === session.cfg[k]);
    if (!same) { if (stateRef.current !== 'idle') halt('idle'); }
    else if (e?.playing) e.update(scale, getSeg);
  }, [session, scale, getSeg, halt]);
  useEffect(() => { mixer.current?.setLevels(levels); }, [levels]);
  useEffect(() => { mixer.current?.setVoice(voice); }, [voice]);

  useEffect(() => {
    const timer = setInterval(() => engine.current?.pump(), 25);
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const { session: s, scale: sc, offsetMs } = args.current;
      if (!s) return;
      const e = engine.current;
      const p = e?.playing ? e.position(mixer.current!.heardNow() - offsetMs / 1000) : held.current;
      painter.paint(p, s, sc);
    };
    raf = requestAnimationFrame(draw);
    const hide = () => { if (document.hidden && (stateRef.current === 'playing' || stateRef.current === 'loading')) halt('interrupted'); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', hide);
    return () => { clearInterval(timer); cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', hide); };
  }, [halt, painter]);
  useEffect(() => () => { engine.current?.stop(); void mixer.current?.ctx.close(); mixer.current = null; engine.current = null; }, []);

  return { state, toggle, toA, seek, painter, voiceError, stop: useCallback(() => halt('idle'), [halt]), probe: useCallback(() => ({ pos: engine.current?.position() ?? null, now: mixer.current?.now() ?? 0 }), []) };
}
